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
    for (const row of liveRows(store.rows(spec.name))) {
      const id = String(row[spec.pk]);
      const cleared: Record<string, unknown> = { ...row, deleted_at: iso };
      for (const column of spec.blank ?? []) cleared[column] = '';
      store.upsertLocal(spec.name, id, cleared, now);
      count += 1;
    }
  }
  return count;
}
