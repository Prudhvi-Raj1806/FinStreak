import type { PendingSweep } from '@/domain/savings';
import { contributionToRow, sweepToRow } from './entities';
import { idFromKey } from './ids';
import type { LocalStore } from './store';

/**
 * The contribution a sweep adds to a goal. Its id comes from the sweep key, so
 * two devices that record the same sweep write the same contribution row, and
 * the server keeps one.
 */
export function contributionIdFor(sweepKey: string): string {
  return idFromKey(`contribution:${sweepKey}`);
}

/**
 * Records sweeps in the sync store, and a goal contribution for each one aimed
 * at a goal that exists. Returns the amount saved.
 */
export function recordSweeps(
  store: LocalStore,
  pending: readonly PendingSweep[],
  goalIds: ReadonlySet<string>,
  now: Date,
): number {
  let total = 0;
  for (const p of pending) {
    store.upsertLocal('savings_sweeps', p.key, sweepToRow(p), now);
    if (p.goalId !== null && goalIds.has(p.goalId)) {
      const id = contributionIdFor(p.key);
      store.upsertLocal(
        'goal_contributions',
        id,
        contributionToRow({ id, goalId: p.goalId, amountPaise: p.amountPaise, date: p.date }),
        now,
      );
    }
    total += p.amountPaise;
  }
  return total;
}
