import { createContext, useContext } from 'react';

/**
 * Lets a screen clear the whole in-memory ledger. The root layout remounts the
 * ledger provider when this is called, which empties every list.
 */
export const ResetLedgerContext = createContext<() => void>(() => {});

export function useResetLedger(): () => void {
  return useContext(ResetLedgerContext);
}
