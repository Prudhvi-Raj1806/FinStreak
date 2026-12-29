import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { useSession } from '@/auth/session';
import { syncTables, type SyncTableSpec } from './engine';
import { canSync, type SyncState } from './status';
import { type LocalStore } from './store';
import { openUserSyncStore } from './open-store';
import { createHttpTransport } from './transport';
import { markAllDeleted } from './erase';

/**
 * Tables synced, parents first: accounts before transactions, goals before their
 * contributions and savings rules, so the server's foreign keys are always satisfied.
 */
export const SYNC_SPECS: SyncTableSpec[] = [
  { name: 'accounts', pk: 'id' },
  { name: 'categories', pk: 'id' },
  { name: 'tags', pk: 'id' },
  { name: 'goals', pk: 'id' },
  { name: 'goal_contributions', pk: 'id' },
  { name: 'split_friends', pk: 'id' },
  { name: 'split_groups', pk: 'id' },
  { name: 'split_expenses', pk: 'id' },
  { name: 'split_settlements', pk: 'id' },
  { name: 'budgets', pk: 'id' },
  { name: 'recurring_bills', pk: 'id' },
  { name: 'savings_rules', pk: 'id' },
  { name: 'savings_sweeps', pk: 'key' },
  { name: 'loans', pk: 'id' },
  { name: 'investment_holdings', pk: 'id' },
  { name: 'investment_sips', pk: 'id' },
  { name: 'transactions', pk: 'id' },
  { name: 'transaction_splits', pk: 'transaction_id' },
  { name: 'transaction_split_lines', pk: 'id' },
  { name: 'unparsed_messages', pk: 'id', blank: ['body'] },
  // Last on purpose: syncTables stops at the first failing table, so a server that
  // does not know this table yet must not block the ones above it.
  { name: 'streaks', pk: 'id' },
];

/** Background sync interval while the app is open and signed in. */
const INTERVAL_MS = 60_000;

export interface SyncApi {
  state: SyncState;
  lastSyncedAt: Date | null;
  error: string | null;
  /** Goes up whenever a sync brought in rows, so screens know to reload from the store. */
  revision: number;
  /** Call after a local write so screens re-read the store. */
  touch: () => void;
  store: LocalStore;
  /** True when the local copy is kept on the device and survives a restart. */
  persistent: boolean;
  /** Marks every row deleted and syncs the deletions, so the server removes the data too. */
  eraseAll: () => Promise<void>;
  syncNow: () => Promise<void>;
}

/** Base URL of the website API, from EXPO_PUBLIC_API_BASE_URL. Null when it is not set. */
export function apiBaseUrl(): string | null {
  const value = process.env.EXPO_PUBLIC_API_BASE_URL?.trim();
  return value ? value : null;
}

const SyncContext = createContext<SyncApi | null>(null);

/**
 * Keeps the device's copy of the user's data in step with the server. It only
 * runs for a signed-in user, and is mounted once per user so a new sign-in starts
 * with an empty local copy.
 */
export function SyncProvider({ children }: { children: ReactNode }) {
  const session = useSession();
  const uid = session.uid;
  const baseUrl = apiBaseUrl();
  const enabled = canSync({ apiConfigured: baseUrl !== null, signedIn: session.status === 'signedIn' && uid !== null });
  const getIdToken = session.getIdToken;

  // One store per mounted provider. The app keys this provider by user, so each user gets their own database.
  const [opened] = useState(() => openUserSyncStore(uid ?? 'anonymous'));
  const store: LocalStore = opened.store;
  const persistent = opened.persistent;
  const [state, setState] = useState<SyncState>('idle');
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const running = useRef(false);
  const touch = useCallback(() => setRevision((r) => r + 1), []);

  const syncNow = useCallback(async () => {
    if (!enabled || baseUrl === null || running.current) return;
    running.current = true;
    setState('syncing');
    setError(null);
    try {
      const transport = createHttpTransport({
        baseUrl,
        getIdToken: async () => {
          const token = await getIdToken();
          if (!token) throw new Error('Sign in required');
          return token;
        },
      });
      const results = await syncTables(store, transport, SYNC_SPECS);
      if (results.some((r) => r.pulled > 0)) setRevision((r) => r + 1);
      setLastSyncedAt(new Date());
      setState('idle');
    } catch (e) {
      setError((e as Error).message);
      setState('error');
    } finally {
      running.current = false;
    }
  }, [enabled, baseUrl, store, getIdToken]);

  useEffect(() => {
    if (!enabled) return;
    // Start the first sync just after mount, so the effect itself does not set state.
    const first = setTimeout(() => void syncNow(), 0);
    const timer = setInterval(() => void syncNow(), INTERVAL_MS);
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'active') void syncNow();
    });
    return () => {
      clearTimeout(first);
      clearInterval(timer);
      subscription.remove();
    };
  }, [enabled, syncNow]);

  const eraseAll = useCallback(async () => {
    markAllDeleted(store, SYNC_SPECS, new Date());
    touch();
    await syncNow();
  }, [store, touch, syncNow]);

  const value = useMemo<SyncApi>(
    () => ({
      eraseAll,
      state: enabled ? state : 'off',
      lastSyncedAt,
      error,
      revision,
      touch,
      store,
      persistent,
      syncNow,
    }),
    [enabled, state, lastSyncedAt, error, revision, touch, store, persistent, syncNow, eraseAll],
  );
  return <SyncContext.Provider value={value}>{children}</SyncContext.Provider>;
}

export function useSyncApi(): SyncApi {
  const api = useContext(SyncContext);
  if (!api) throw new Error('useSyncApi must be used inside SyncProvider');
  return api;
}
