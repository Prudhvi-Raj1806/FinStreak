import { useCallback } from 'react';
import { useLedger } from '@/data/transactions';
import { useUserSetting } from '@/data/userSetting';
import { parseStreakTarget, reconcile, type ReconcileOutcome, type StreakState } from '@/domain/streak';

/** The number of reconciled days this user is aiming for, kept on this device. */
export function useStreakTarget(): { target: number; setTarget: (days: number) => void } {
  const { value, save } = useUserSetting('streak-target');
  return { target: parseStreakTarget(value), setTarget: (days) => save(String(days)) };
}

/**
 * The reconcile streak for the signed-in user. It is stored in the sync store
 * as the `streaks` table, so it syncs like the rest of the ledger.
 */
export function useStreak(): {
  streak: StreakState;
  reconcileNow: (actualPaise: number, expectedPaise: number, now: Date) => ReconcileOutcome;
} {
  const { streak, saveStreak } = useLedger();

  const reconcileNow = useCallback(
    (actualPaise: number, expectedPaise: number, now: Date): ReconcileOutcome => {
      const outcome = reconcile(streak, actualPaise, expectedPaise, now);
      if (outcome.matched) saveStreak(outcome.state);
      return outcome;
    },
    [streak, saveStreak],
  );

  return { streak, reconcileNow };
}
