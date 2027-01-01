import * as SQLite from 'expo-sqlite';
import * as Crypto from 'expo-crypto';
import type { DbFactory, Hasher, SqlDb } from './types';

export const expoFactory: DbFactory = {
  async open(name) {
    const db = await SQLite.openDatabaseAsync(name);
    await db.execAsync('PRAGMA journal_mode = WAL;');
    const wrap: SqlDb = {
      exec: (sql) => db.execAsync(sql),
      run: async (sql, params = []) => {
        await db.runAsync(sql, params);
      },
      all: (sql, params = []) => db.getAllAsync(sql, params),
      first: (sql, params = []) => db.getFirstAsync(sql, params),
      tx: (fn) => db.withTransactionAsync(fn),
      close: () => db.closeAsync(),
    };
    return wrap;
  },
  remove: (name) => SQLite.deleteDatabaseAsync(name),
};

export const expoHasher: Hasher = (s) =>
  Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, s);
