import { useMemo } from 'react';
import { useLedger } from '@/data/transactions';
import { useStreak } from '@/data/streak';
import { computeFinScore } from '@/domain/finscore';
import { useLessonResults } from './lessonStore';

/** The FinScore for the signed-in user's ledger, at the given moment. */
export function useFinScore(now: Date): number {
  const ledger = useLedger();
  const { streak } = useStreak();
  const lessons = useLessonResults(ledger.uid);
  return useMemo(
    () =>
      computeFinScore({
        now,
        txns: ledger.spend,
        accounts: ledger.accounts,
        budgets: ledger.budgets,
        goals: ledger.goals,
        contributions: ledger.contributions,
        loans: ledger.loans,
        streak,
        learning: Object.values(lessons),
      }).score,
    [now, ledger, streak, lessons],
  );
}
