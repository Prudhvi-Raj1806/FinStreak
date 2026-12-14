import { createMemoryStore, type LocalStore } from './store';

export interface OpenedStore {
  store: LocalStore;
  /** True when the store is on the device's database and survives a restart. */
  persistent: boolean;
}

/**
 * Web build: expo-sqlite's web worker does not bundle here, so the sync store
 * is kept in memory. The phone build uses open-store.native.ts, which opens a
 * per-user SQLite database instead.
 */
export function openUserSyncStore(_uid: string): OpenedStore {
  return { store: createMemoryStore(), persistent: false };
}
