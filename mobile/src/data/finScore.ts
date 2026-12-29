import { useMemo } from 'react';
import { useLedger } from '@/data/transactions';
import { useStreak } from '@/data/streak';
import { computeFinScore } from '@/domain/finscore';

/** The FinScore for the signed-in user's ledger, at the given moment. */
export function useFinScore(now: Date): number {
  const ledger = useLedger();
  const { streak } = useStreak();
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
      }).score,
    [now, ledger, streak],
  );
}
