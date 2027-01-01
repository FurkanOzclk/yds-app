import { ulid } from '../lib/ulid';
import { migrate, REGISTRY_MIGRATIONS } from './migrations';
import { DbFactory, Hasher, ProfileMeta, profileDbName, REGISTRY_DB, SqlDb } from './types';

interface Row {
  id: string;
  name: string;
  pin_hash: string | null;
  pin_salt: string | null;
  created_at: number;
  last_opened_at: number | null;
}

const toMeta = (r: Row): ProfileMeta => ({
  id: r.id,
  name: r.name,
  hasPin: !!r.pin_hash,
  createdAt: r.created_at,
  lastOpenedAt: r.last_opened_at,
});

/** Profil listesi: ayrı, küçük bir veritabanı. İlerleme verisi burada tutulmaz. */
export class Registry {
  private constructor(
    private db: SqlDb,
    private factory: DbFactory,
    private hasher: Hasher,
    public readonly deviceId: string,
  ) {}

  static async open(factory: DbFactory, hasher: Hasher): Promise<Registry> {
    const db = await factory.open(REGISTRY_DB);
    await migrate(db, REGISTRY_MIGRATIONS);
    let row = await db.first<{ value: string }>(`SELECT value FROM meta WHERE key='device_id'`);
    if (!row) {
      const id = ulid();
      await db.run(`INSERT INTO meta(key, value) VALUES ('device_id', ?)`, [id]);
      row = { value: id };
    }
    return new Registry(db, factory, hasher, row.value);
  }

  async list(): Promise<ProfileMeta[]> {
    const rows = await this.db.all<Row>(`SELECT * FROM profiles ORDER BY created_at, id`);
    return rows.map(toMeta);
  }

  async get(id: string): Promise<ProfileMeta | null> {
    const r = await this.db.first<Row>(`SELECT * FROM profiles WHERE id = ?`, [id]);
    return r ? toMeta(r) : null;
  }

  private async pinFields(pin: string | null | undefined): Promise<[string | null, string | null]> {
    if (!pin) return [null, null];
    const salt = ulid();
    return [await this.hasher(salt + pin), salt];
  }

  async create(input: { name: string; pin?: string | null }, now = Date.now()): Promise<ProfileMeta> {
    const id = ulid(now).toLowerCase();
    const [hash, salt] = await this.pinFields(input.pin);
    await this.db.run(
      `INSERT INTO profiles(id, name, pin_hash, pin_salt, created_at, last_opened_at) VALUES (?,?,?,?,?,NULL)`,
      [id, input.name.trim(), hash, salt, now],
    );
    return (await this.get(id))!;
  }

  async verifyPin(id: string, pin: string): Promise<boolean> {
    const r = await this.db.first<Row>(`SELECT * FROM profiles WHERE id = ?`, [id]);
    if (!r) return false;
    if (!r.pin_hash) return true;
    return (await this.hasher((r.pin_salt ?? '') + pin)) === r.pin_hash;
  }

  async update(id: string, patch: { name?: string; pin?: string | null }): Promise<void> {
    if (patch.name !== undefined) {
      await this.db.run(`UPDATE profiles SET name = ? WHERE id = ?`, [patch.name.trim(), id]);
    }
    if (patch.pin !== undefined) {
      const [hash, salt] = await this.pinFields(patch.pin);
      await this.db.run(`UPDATE profiles SET pin_hash = ?, pin_salt = ? WHERE id = ?`, [hash, salt, id]);
    }
  }

  async touch(id: string, now = Date.now()): Promise<void> {
    await this.db.run(`UPDATE profiles SET last_opened_at = ? WHERE id = ?`, [now, id]);
  }

  /** Profili ve ilerleme dosyasını kalıcı olarak siler. Önce profil deposu kapatılmalı. */
  async remove(id: string): Promise<void> {
    await this.factory.remove(profileDbName(id));
    await this.db.run(`DELETE FROM profiles WHERE id = ?`, [id]);
  }

  async getMeta(key: string): Promise<string | null> {
    const r = await this.db.first<{ value: string }>(`SELECT value FROM meta WHERE key = ?`, [key]);
    return r?.value ?? null;
  }

  async setMeta(key: string, value: string): Promise<void> {
    await this.db.run(`INSERT OR REPLACE INTO meta(key, value) VALUES (?, ?)`, [key, value]);
  }

  close() {
    return this.db.close();
  }
}
