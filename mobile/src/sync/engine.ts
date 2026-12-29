import type { LocalStore, ServerRow } from './store';

/** What the engine needs from the server. The HTTP transport implements this. */
export interface Transport {
  /** Rows changed after `since` for the signed-in user, oldest first. */
  pull(table: string, since: string): Promise<{ rows: ServerRow[]; hasMore: boolean }>;
  /** Writes rows. The server keeps each row only if it is newer than its copy. */
  push(table: string, rows: ServerRow[]): Promise<{ accepted: number }>;
}

/** Re-read this far before the cursor, so a row sharing the cursor's timestamp is never missed. */
export const OVERLAP_MS = 1000;
/** Most rows sent in one push request. Matches the server limit. */
export const PUSH_BATCH = 200;
const MAX_PULL_ROUNDS = 100;
const EPOCH = '1970-01-01T00:00:00.000Z';

export interface SyncTableSpec {
  name: string;
  pk: string;
  /** Columns cleared before a row is deleted, so its content does not outlive the delete. */
  blank?: readonly string[];
}

/** Sends the device's unpushed rows. A row is marked clean only after the server accepts it. */
export async function pushTable(store: LocalStore, transport: Transport, spec: SyncTableSpec): Promise<number> {
  const dirty = store.dirtyRows(spec.name);
  let sent = 0;
  for (let i = 0; i < dirty.length; i += PUSH_BATCH) {
    const batch = dirty.slice(i, i + PUSH_BATCH);
    await transport.push(spec.name, batch.map((d) => d.row));
    store.markClean(spec.name, batch.map((d) => d.id));
    sent += batch.length;
  }
  return sent;
}

/**
 * Applies one row from the server. A local row that has unpushed changes wins
 * when it is at least as new; otherwise the server's row replaces it when newer.
 * Returns true when the local store changed.
 */
export function applyRemote(store: LocalStore, spec: SyncTableSpec, row: ServerRow): boolean {
  const id = String(row[spec.pk]);
  const remoteTs = Date.parse(String(row.updated_at));
  const local = store.get(spec.name, id);
  if (!local) {
    store.put(spec.name, id, row, false);
    return true;
  }
  const localTs = Date.parse(String(local.row.updated_at));
  if (local.dirty && localTs >= remoteTs) return false;
  if (!local.dirty && remoteTs <= localTs) return false;
  store.put(spec.name, id, row, false);
  return true;
}

/** Pulls every row changed since the cursor, page by page, and advances the cursor. */
export async function pullTable(store: LocalStore, transport: Transport, spec: SyncTableSpec): Promise<number> {
  let since = store.cursor(spec.name) ?? EPOCH;
  let changed = 0;
  for (let round = 0; round < MAX_PULL_ROUNDS; round++) {
    const from = new Date(Date.parse(since) - OVERLAP_MS).toISOString();
    const page = await transport.pull(spec.name, from);
    let newest = since;
    for (const row of page.rows) {
      const ts = String(row.updated_at);
      if (Date.parse(ts) > Date.parse(newest)) newest = ts;
      if (applyRemote(store, spec, row)) changed++;
    }
    if (Date.parse(newest) > Date.parse(since)) store.setCursor(spec.name, newest);
    // Stop when the server has nothing more, or when a page brought nothing newer (no progress).
    if (!page.hasMore || newest === since) break;
    since = newest;
  }
  return changed;
}

/** Push then pull, table by table. Returns counts per table. */
export async function syncTables(
  store: LocalStore,
  transport: Transport,
  specs: readonly SyncTableSpec[],
): Promise<{ table: string; pushed: number; pulled: number }[]> {
  const results: { table: string; pushed: number; pulled: number }[] = [];
  for (const spec of specs) {
    const pushed = await pushTable(store, transport, spec);
    const pulled = await pullTable(store, transport, spec);
    results.push({ table: spec.name, pushed, pulled });
  }
  return results;
}
