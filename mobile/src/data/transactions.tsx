import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import type { Txn } from '@/domain/activity';
import { upsertAccount, type Account } from '@/domain/accounts';
import { upsertBudget, type Budget } from '@/domain/budgets';
import { payBill, type StoredBill } from '@/domain/recurring';
import type { Contribution, Goal } from '@/domain/goals';
import { advanceSipDate, type StoredHolding, type StoredSip } from '@/domain/investments';
import {
  addCustomCategory,
  type CategoryType,
  type CustomCategory,
} from '@/domain/categories';
import { addCustomTag, type TransactionTag } from '@/domain/tags';

/**
 * In-memory ledger for the screens. This is a placeholder for the real data
 * layer (Postgres via the website API, mirrored in expo-sqlite). Nothing here is
 * persisted, so data resets on restart.
 */
export interface Ledger {
  txns: Txn[];
  accounts: Account[];
  budgets: Budget[];
  bills: StoredBill[];
  goals: Goal[];
  contributions: Contribution[];
  holdings: StoredHolding[];
  sips: StoredSip[];
  addTxn: (draft: Omit<Txn, 'id'>) => void;
  /** Returns true when the balance was merged into an existing account. */
  addAccount: (draft: Omit<Account, 'id'>) => boolean;
  saveBudget: (draft: Omit<Budget, 'id'>) => void;
  removeBudget: (id: string) => void;
  addBill: (draft: Omit<StoredBill, 'id'>) => void;
  updateBill: (id: string, changes: Omit<StoredBill, 'id'>) => void;
  removeBill: (id: string) => void;
  /** Records a payment for the bill today and moves its due date on. */
  payBillNow: (id: string, today: Date) => void;
  addGoal: (draft: Omit<Goal, 'id'>) => void;
  removeGoal: (id: string) => void;
  /** Adds money to a goal. Contributions are never edited, only added or removed with the goal. */
  contributeToGoal: (goalId: string, amountPaise: number, date: Date) => void;
  addHolding: (draft: Omit<StoredHolding, 'id'>) => void;
  updateHolding: (id: string, changes: Omit<StoredHolding, 'id'>) => void;
  removeHolding: (id: string) => void;
  addSip: (draft: Omit<StoredSip, 'id'>) => void;
  updateSip: (id: string, changes: Omit<StoredSip, 'id'>) => void;
  removeSip: (id: string) => void;
  /** Moves a SIP's next instalment on by one period. No expense is recorded, as in the Flutter app. */
  markSipPaid: (id: string) => void;
  customCategories: CustomCategory[];
  customTags: TransactionTag[];
  /** Returns an error message, or null when the category was added. */
  addCustomCategory: (draft: { name: string; type: CategoryType }) => string | null;
  removeCustomCategory: (id: string) => void;
  /** Returns an error message, or null when the tag was added. */
  addCustomTag: (draft: { label: string; emoji: string }) => string | null;
  removeCustomTag: (id: string) => void;
}

const LedgerContext = createContext<Ledger | null>(null);

let nextLocalId = 1;
function newLocalId(prefix: string): string {
  // Local ids only. The sync layer will assign UUIDs.
  return `${prefix}-${nextLocalId++}`;
}

export function TransactionsProvider({ children }: { children: ReactNode }) {
  const [txns, setTxns] = useState<Txn[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [bills, setBills] = useState<StoredBill[]>([]);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [contributions, setContributions] = useState<Contribution[]>([]);
  const [holdings, setHoldings] = useState<StoredHolding[]>([]);
  const [sips, setSips] = useState<StoredSip[]>([]);
  const [customCategories, setCustomCategories] = useState<CustomCategory[]>([]);
  const [customTags, setCustomTags] = useState<TransactionTag[]>([]);

  const addCustomCategoryAction = useCallback(
    (draft: { name: string; type: CategoryType }) => {
      const result = addCustomCategory(customCategories, draft, newLocalId('cat'));
      if (!result.ok) return result.error;
      setCustomCategories(result.categories);
      return null;
    },
    [customCategories],
  );

  const removeCustomCategory = useCallback((id: string) => {
    setCustomCategories((prev) => prev.filter((c) => c.id !== id));
  }, []);

  const addCustomTagAction = useCallback(
    (draft: { label: string; emoji: string }) => {
      const result = addCustomTag(customTags, draft, newLocalId('tag'));
      if (!result.ok) return result.error;
      setCustomTags(result.tags);
      return null;
    },
    [customTags],
  );

  const removeCustomTag = useCallback((id: string) => {
    setCustomTags((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addTxn = useCallback((draft: Omit<Txn, 'id'>) => {
    const id = newLocalId('txn');
    setTxns((prev) => [{ ...draft, id }, ...prev]);
  }, []);

  const addAccount = useCallback(
    (draft: Omit<Account, 'id'>) => {
      const result = upsertAccount(accounts, draft, newLocalId('acc'));
      setAccounts(result.accounts);
      return result.merged;
    },
    [accounts],
  );

  const saveBudget = useCallback((draft: Omit<Budget, 'id'>) => {
    setBudgets((prev) => upsertBudget(prev, draft, newLocalId('bud')));
  }, []);

  const removeBudget = useCallback((id: string) => {
    setBudgets((prev) => prev.filter((b) => b.id !== id));
  }, []);

  const addBill = useCallback((draft: Omit<StoredBill, 'id'>) => {
    setBills((prev) => [...prev, { ...draft, id: newLocalId('bill') }]);
  }, []);

  const updateBill = useCallback((id: string, changes: Omit<StoredBill, 'id'>) => {
    setBills((prev) => prev.map((b) => (b.id === id ? { ...changes, id } : b)));
  }, []);

  const removeBill = useCallback((id: string) => {
    setBills((prev) => prev.filter((b) => b.id !== id));
  }, []);

  const payBillNow = useCallback(
    (id: string, today: Date) => {
      const bill = bills.find((b) => b.id === id);
      if (!bill) return;
      const payment = payBill(bill, today);
      if (payment.expense) {
        const expense = payment.expense;
        setTxns((prev) => [{ ...expense, id: newLocalId('txn') }, ...prev]);
      }
      setBills((prev) => prev.map((b) => (b.id === id ? { ...b, nextDue: payment.nextDue } : b)));
    },
    [bills],
  );

  const addGoal = useCallback((draft: Omit<Goal, 'id'>) => {
    setGoals((prev) => [...prev, { ...draft, id: newLocalId('goal') }]);
  }, []);

  const removeGoal = useCallback((id: string) => {
    setGoals((prev) => prev.filter((g) => g.id !== id));
    setContributions((prev) => prev.filter((c) => c.goalId !== id));
  }, []);

  const contributeToGoal = useCallback((goalId: string, amountPaise: number, date: Date) => {
    setContributions((prev) => [...prev, { id: newLocalId('contrib'), goalId, amountPaise, date }]);
  }, []);

  const addHolding = useCallback((draft: Omit<StoredHolding, 'id'>) => {
    setHoldings((prev) => [...prev, { ...draft, id: newLocalId('hold') }]);
  }, []);

  const updateHolding = useCallback((id: string, changes: Omit<StoredHolding, 'id'>) => {
    setHoldings((prev) => prev.map((h) => (h.id === id ? { ...changes, id } : h)));
  }, []);

  const removeHolding = useCallback((id: string) => {
    setHoldings((prev) => prev.filter((h) => h.id !== id));
  }, []);

  const addSip = useCallback((draft: Omit<StoredSip, 'id'>) => {
    setSips((prev) => [...prev, { ...draft, id: newLocalId('sip') }]);
  }, []);

  const updateSip = useCallback((id: string, changes: Omit<StoredSip, 'id'>) => {
    setSips((prev) => prev.map((s) => (s.id === id ? { ...changes, id } : s)));
  }, []);

  const removeSip = useCallback((id: string) => {
    setSips((prev) => prev.filter((s) => s.id !== id));
  }, []);

  const markSipPaid = useCallback((id: string) => {
    setSips((prev) =>
      prev.map((s) => (s.id === id ? { ...s, nextDate: advanceSipDate(s.nextDate, s.frequency) } : s)),
    );
  }, []);

  const value = useMemo<Ledger>(
    () => ({
      txns,
      accounts,
      budgets,
      bills,
      goals,
      contributions,
      holdings,
      sips,
      addTxn,
      addAccount,
      saveBudget,
      removeBudget,
      addBill,
      updateBill,
      removeBill,
      payBillNow,
      addGoal,
      removeGoal,
      contributeToGoal,
      addHolding,
      updateHolding,
      removeHolding,
      addSip,
      updateSip,
      removeSip,
      markSipPaid,
      customCategories,
      customTags,
      addCustomCategory: addCustomCategoryAction,
      removeCustomCategory,
      addCustomTag: addCustomTagAction,
      removeCustomTag,
    }),
    [
      customCategories,
      customTags,
      addCustomCategoryAction,
      removeCustomCategory,
      addCustomTagAction,
      removeCustomTag,
      txns,
      accounts,
      budgets,
      bills,
      goals,
      contributions,
      holdings,
      sips,
      addTxn,
      addAccount,
      saveBudget,
      removeBudget,
      addBill,
      updateBill,
      removeBill,
      payBillNow,
      addGoal,
      removeGoal,
      contributeToGoal,
      addHolding,
      updateHolding,
      removeHolding,
      addSip,
      updateSip,
      removeSip,
      markSipPaid,
    ],
  );
  return <LedgerContext.Provider value={value}>{children}</LedgerContext.Provider>;
}

export function useLedger(): Ledger {
  const ledger = useContext(LedgerContext);
  if (!ledger) throw new Error('useLedger must be used inside TransactionsProvider');
  return ledger;
}

/** Kept for screens that only need transactions. */
export function useTransactions(): Pick<Ledger, 'txns' | 'addTxn'> {
  const { txns, addTxn } = useLedger();
  return { txns, addTxn };
}
