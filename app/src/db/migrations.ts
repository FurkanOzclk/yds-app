import type { SqlDb } from './types';

/**
 * Sürümlü şema değişiklikleri. Her eleman bir sürümdür; YALNIZCA sona ekleyin,
 * mevcut elemanları değiştirmeyin (kullanıcı verisi bunlara göre taşınmıştır).
 */
export const PROFILE_MIGRATIONS: string[][] = [
  [
    `CREATE TABLE IF NOT EXISTS events (
       id TEXT PRIMARY KEY NOT NULL,
       device_id TEXT NOT NULL,
       ts INTEGER NOT NULL,
       type TEXT NOT NULL,
       payload TEXT NOT NULL
     )`,
    `CREATE INDEX IF NOT EXISTS events_ts ON events(ts)`,
    `CREATE TABLE IF NOT EXISTS settings (
       key TEXT PRIMARY KEY NOT NULL,
       value TEXT NOT NULL,
       updated_at INTEGER NOT NULL
     )`,
  ],
];

export const REGISTRY_MIGRATIONS: string[][] = [
  [
    `CREATE TABLE IF NOT EXISTS profiles (
       id TEXT PRIMARY KEY NOT NULL,
       name TEXT NOT NULL,
       pin_hash TEXT,
       pin_salt TEXT,
       created_at INTEGER NOT NULL,
       last_opened_at INTEGER
     )`,
    `CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL)`,
  ],
];

export async function migrate(db: SqlDb, migrations: string[][]): Promise<void> {
  const row = await db.first<{ user_version: number }>('PRAGMA user_version');
  const current = row?.user_version ?? 0;
  for (let v = current; v < migrations.length; v++) {
    await db.tx(async () => {
      for (const sql of migrations[v]) await db.run(sql);
    });
    await db.exec(`PRAGMA user_version = ${v + 1}`);
  }
}
