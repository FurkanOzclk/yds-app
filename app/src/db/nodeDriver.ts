// Yalnızca testlerde kullanılır: Node'un yerleşik SQLite modülü.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { DatabaseSync } = require('node:sqlite');
import type { DbFactory, Hasher, SqlDb, SqlParam } from './types';

export function createNodeFactory(dir: string): DbFactory {
  return {
    async open(name) {
      const db = new DatabaseSync(path.join(dir, name));
      const wrap: SqlDb = {
        async exec(sql) {
          db.exec(sql);
        },
        async run(sql, params: SqlParam[] = []) {
          db.prepare(sql).run(...params);
        },
        async all<T>(sql: string, params: SqlParam[] = []) {
          return db.prepare(sql).all(...params).map((r: object) => ({ ...r })) as T[];
        },
        async first<T>(sql: string, params: SqlParam[] = []) {
          const r = db.prepare(sql).get(...params);
          return r ? ({ ...r } as T) : null;
        },
        async tx(fn) {
          db.exec('BEGIN');
          try {
            await fn();
            db.exec('COMMIT');
          } catch (e) {
            db.exec('ROLLBACK');
            throw e;
          }
        },
        async close() {
          db.close();
        },
      };
      return wrap;
    },
    async remove(name) {
      fs.rmSync(path.join(dir, name), { force: true });
    },
  };
}

export const nodeHasher: Hasher = async (s) => crypto.createHash('sha256').update(s).digest('hex');
