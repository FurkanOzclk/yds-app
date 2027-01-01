import { ulid } from '../lib/ulid';
import { migrate, PROFILE_MIGRATIONS } from './migrations';
import {
  AppEvent,
  DbFactory,
  DEFAULT_SETTINGS,
  EventType,
  profileDbName,
  SettingRow,
  Settings,
  SqlDb,
} from './types';

interface EventRow {
  id: string;
  device_id: string;
  ts: number;
  type: EventType;
  payload: string;
}

const fromRow = (r: EventRow): AppEvent => ({ ...r, payload: JSON.parse(r.payload) });

/** Tek profilin ilerleme deposu: salt-ekleme olay günlüğü + ayarlar. */
export class ProfileStore {
  private constructor(
    private db: SqlDb,
    public readonly profileId: string,
    public readonly deviceId: string,
  ) {}

  static async open(factory: DbFactory, profileId: string, deviceId: string): Promise<ProfileStore> {
    const db = await factory.open(profileDbName(profileId));
    await migrate(db, PROFILE_MIGRATIONS);
    return new ProfileStore(db, profileId, deviceId);
  }

  async append(type: EventType, payload: Record<string, unknown>, ts = Date.now()): Promise<AppEvent> {
    const e: AppEvent = { id: ulid(ts), device_id: this.deviceId, ts, type, payload };
    await this.db.run(`INSERT INTO events(id, device_id, ts, type, payload) VALUES (?,?,?,?,?)`, [
      e.id,
      e.device_id,
      e.ts,
      e.type,
      JSON.stringify(e.payload),
    ]);
    return e;
  }

  /** Çok sayıda olayı tek işlemde ekler (toplu "biliyorum"). */
  async appendMany(items: { type: EventType; payload: Record<string, unknown> }[], ts = Date.now()): Promise<AppEvent[]> {
    const out: AppEvent[] = [];
    await this.db.tx(async () => {
      for (const it of items) out.push(await this.append(it.type, it.payload, ts));
    });
    return out;
  }

  async events(): Promise<AppEvent[]> {
    const rows = await this.db.all<EventRow>(`SELECT * FROM events ORDER BY ts, id`);
    return rows.map(fromRow);
  }

  /** Aynı id'li olay tekrar eklenmez. Eklenen olay sayısını döndürür. */
  async importEvents(events: AppEvent[]): Promise<number> {
    let added = 0;
    await this.db.tx(async () => {
      for (const e of events) {
        const exists = await this.db.first(`SELECT 1 AS x FROM events WHERE id = ?`, [e.id]);
        if (exists) continue;
        await this.db.run(`INSERT INTO events(id, device_id, ts, type, payload) VALUES (?,?,?,?,?)`, [
          e.id,
          e.device_id,
          e.ts,
          e.type,
          JSON.stringify(e.payload ?? {}),
        ]);
        added++;
      }
    });
    return added;
  }

  async settingRows(): Promise<SettingRow[]> {
    const rows = await this.db.all<{ key: string; value: string; updated_at: number }>(
      `SELECT * FROM settings ORDER BY key`,
    );
    return rows.map((r) => ({ key: r.key, value: JSON.parse(r.value), updated_at: r.updated_at }));
  }

  async getSettings(): Promise<Settings> {
    const s: Settings = { ...DEFAULT_SETTINGS };
    for (const r of await this.settingRows()) {
      if (r.key in s) (s as unknown as Record<string, unknown>)[r.key] = r.value;
    }
    return s;
  }

  async setSetting<K extends keyof Settings>(key: K, value: Settings[K], ts = Date.now()): Promise<void> {
    await this.db.run(`INSERT OR REPLACE INTO settings(key, value, updated_at) VALUES (?,?,?)`, [
      key,
      JSON.stringify(value),
      ts,
    ]);
  }

  /** Son yazan kazanır: yalnızca daha yeni `updated_at` mevcut değeri ezer. */
  async importSettings(rows: SettingRow[]): Promise<void> {
    await this.db.tx(async () => {
      for (const r of rows) {
        const cur = await this.db.first<{ updated_at: number }>(
          `SELECT updated_at FROM settings WHERE key = ?`,
          [r.key],
        );
        if (cur && cur.updated_at >= r.updated_at) continue;
        await this.db.run(`INSERT OR REPLACE INTO settings(key, value, updated_at) VALUES (?,?,?)`, [
          r.key,
          JSON.stringify(r.value),
          r.updated_at,
        ]);
      }
    });
  }

  /** "Tamamen değiştir": tüm olay ve ayarları tek işlemde yedektekilerle değiştirir. */
  async replaceAll(events: AppEvent[], settings: SettingRow[]): Promise<number> {
    await this.db.tx(async () => {
      await this.db.run(`DELETE FROM events`);
      await this.db.run(`DELETE FROM settings`);
      for (const e of events) {
        await this.db.run(`INSERT OR IGNORE INTO events(id, device_id, ts, type, payload) VALUES (?,?,?,?,?)`, [
          e.id,
          e.device_id,
          e.ts,
          e.type,
          JSON.stringify(e.payload ?? {}),
        ]);
      }
      for (const r of settings) {
        await this.db.run(`INSERT OR REPLACE INTO settings(key, value, updated_at) VALUES (?,?,?)`, [r.key, JSON.stringify(r.value), r.updated_at]);
      }
    });
    return events.length;
  }

  async clearAll(): Promise<void> {
    await this.db.tx(async () => {
      await this.db.run(`DELETE FROM events`);
      await this.db.run(`DELETE FROM settings`);
    });
  }

  close() {
    return this.db.close();
  }
}
