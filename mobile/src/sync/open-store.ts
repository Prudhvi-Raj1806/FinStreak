import { createMemoryStore, type LocalStore } from './store';
import { createWebStore } from './web-store';

export interface OpenedStore {
  store: LocalStore;
  /** True when the store is on the device's database and survives a restart. */
  persistent: boolean;
}

/**
 * Web build: the sync store is saved in the browser's localStorage, one key per
 * user, so a reload keeps the ledger. If localStorage is not available, it falls
 * back to memory and says so. The phone build uses open-store.native.ts.
 */
export function openUserSyncStore(uid: string): OpenedStore {
  try {
    if (typeof localStorage !== 'undefined') {
      return { store: createWebStore(localStorage, `finstreak-sync:${uid}`).store, persistent: true };
    }
  } catch {
    // Storage can be blocked (private mode, disabled cookies). Fall through to memory.
  }
  return { store: createMemoryStore(), persistent: false };
}
