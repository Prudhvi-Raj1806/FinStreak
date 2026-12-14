import { openDatabaseSync, type SQLiteBindParams, type SQLiteDatabase } from 'expo-sqlite';
import { storeFileName, createSqliteStore, type SqlDb } from './sqlite-store';
import { createMemoryStore } from './store';
import type { OpenedStore } from './open-store';

/** expo-sqlite's database, seen through the small interface the store uses. */
function fromExpo(db: SQLiteDatabase): SqlDb {
  return {
    execSync: (source) => db.execSync(source),
    runSync: (source, params) => db.runSync(source, params as SQLiteBindParams),
    getAllSync: (source, params) => db.getAllSync(source, params as SQLiteBindParams),
    getFirstSync: (source, params) => db.getFirstSync(source, params as SQLiteBindParams),
  };
}

/**
 * Phones: each user gets their own database file. If it cannot be opened, the
 * app falls back to an in-memory store and says so.
 */
export function openUserSyncStore(uid: string): OpenedStore {
  try {
    return { store: createSqliteStore(fromExpo(openDatabaseSync(storeFileName(uid)))), persistent: true };
  } catch {
    return { store: createMemoryStore(), persistent: false };
  }
}
