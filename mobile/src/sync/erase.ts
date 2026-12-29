import { liveRows } from './entities';
import type { LocalStore } from './store';

export interface EraseSpec {
  name: string;
  pk: string;
  /** Columns cleared before a row is deleted. */
  blank?: readonly string[];
}

/**
 * Soft-deletes every live row in the given tables. The deletions are marked dirty,
 * so the next sync sends them and the server removes the data too. Returns how many
 * rows were marked.
 */
export function markAllDeleted(store: LocalStore, specs: readonly EraseSpec[], now: Date): number {
  const iso = now.toISOString();
  let count = 0;
  for (const spec of specs) {
    // Tables that blank content also visit rows deleted earlier, so none keeps its text.
    const rows = spec.blank ? store.rows(spec.name) : liveRows(store.rows(spec.name));
    for (const row of rows) {
      const id = String(row[spec.pk]);
      const blankNeeded = (spec.blank ?? []).some((column) => row[column] !== '' && row[column] != null);
      if (row.deleted_at && !blankNeeded) continue;
      const cleared: Record<string, unknown> = { ...row, deleted_at: row.deleted_at ?? iso };
      for (const column of spec.blank ?? []) cleared[column] = '';
      store.upsertLocal(spec.name, id, cleared, now);
      count += 1;
    }
  }
  return count;
}
