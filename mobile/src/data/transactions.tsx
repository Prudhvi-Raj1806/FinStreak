import { createContext, useCallback, useContext, useMemo, type ReactNode } from 'react';
import { linkedIds, type Txn } from '@/domain/activity';
import { spendTxns, type SplitLine, type SplitsByTxn } from '@/domain/transactionSplits';
import { upsertAccount, type Account } from '@/domain/accounts';
import { findAccount, importDraft, planImport } from '@/domain/intake';
import type { ParsedTransaction } from '@/import/types';
import { upsertBudget, type Budget } from '@/domain/budgets';
import type { UnparsedMessage } from '@/domain/unparsed';
import { payBill, type StoredBill } from '@/domain/recurring';
import type { Contribution, Goal } from '@/domain/goals';
import { advanceSipDate, type StoredHolding, type StoredSip } from '@/domain/investments';
import { addCustomCategory, type CategoryType, type CustomCategory } from '@/domain/categories';
import { addCustomTag, type TransactionTag } from '@/domain/tags';
import { cashEntriesFrom, pendingSweeps, type SavingsRuleType, type StoredSavingsRule, type SweepRecord } from '@/domain/savings';
import { addFriend, type SplitExpense, type SplitFriend, type SplitGroup, type SplitSettlement } from '@/domain/split';
import { reconcileLoan, type Loan } from '@/domain/loans';
import { useSyncApi } from '@/sync/SyncProvider';
import { newUuid } from '@/sync/ids';
import type { LocalStore, ServerRow } from '@/sync/store';
import {
  accountToRow,
  transactionToRow,
} from '@/sync/mapping';
import { accountsFromStore, transactionsFromStore } from '@/sync/selectors';
import {
  billFromRow,
  billToRow,
  budgetFromRow,
  budgetToRow,
  categoryFromRow,
  categoryToRow,
  contributionFromRow,
  contributionToRow,
  goalFromRow,
  goalToRow,
  holdingFromRow,
  holdingToRow,
  liveRows,
  loanFromRow,
  loanToRow,
  savingsRuleFromRow,
  savingsRuleToRow,
  sipFromRow,
  sipToRow,
  sweepFromRow,
  tagFromRow,
  tagToRow,
  friendFromRow,
  friendToRow,
  groupFromRow,
  splitLineToRow,
  splitsFromRows,
  transactionSplitToRow,
  groupToRow,
  settlementFromRow,
  settlementToRow,
  splitExpenseFromRow,
  splitExpenseToRow,
  streakFromRows,
  streakRowId,
  streakToRow,
  unparsedFromRow,
  unparsedToRow,
} from '@/sync/entities';
import type { StreakState } from '@/domain/streak';
import { recordSweeps } from '@/sync/sweeps';

export type StoredSplitExpense = SplitExpense & { description: string };

/**
 * Everything the screens read and write. Accounts, transactions, budgets, bills,
 * goals and their contributions, holdings, SIPs, custom categories and tags,
 * savings rules and loans live in the sync store, so they survive a restart and
 * sync for a signed-in user. Savings sweeps and the split-bill data are still
 * kept only in memory (see MIGRATION.md).
 */
export interface Ledger {
  /** The signed-in user's id. Used for what is kept on this device only. */
  uid: string;
  txns: Txn[];
  /** The parts of each transaction the user split between categories. */
  splits: SplitsByTxn;
  /** The transactions with each split replaced by its parts. Use it for anything totalled by category. */
  spend: Txn[];
  /** Replaces a transaction's split with these parts. */
  saveSplit: (txnId: string, lines: readonly SplitLine[]) => void;
  /** Puts a split transaction back to one entry in its own category. */
  removeSplit: (txnId: string) => void;
  accounts: Account[];
  budgets: Budget[];
  bills: StoredBill[];
  goals: Goal[];
  contributions: Contribution[];
  holdings: StoredHolding[];
  sips: StoredSip[];
  addTxn: (draft: Omit<Txn, 'id'>) => void;
  /** Saves changes to a transaction. Fields that are not passed, such as where it was imported from, are kept. */
  updateTxn: (id: string, changes: Partial<Omit<Txn, 'id'>>) => void;
  /** Deletes a transaction. For a transfer, both of its rows go. */
  removeTxn: (id: string) => void;
  /** Records a transfer as two linked rows: money out of one account and into the other. */
  addTransfer: (draft: { fromAccountId: string; toAccountId: string; amountPaise: number; occurredOn: Date; memo: string }) => void;
  /**
   * Saves a parsed statement, SMS or email batch. Duplicates are skipped, and each
   * row is linked to its account. Accounts that do not exist yet are created only
   * when addAccounts is true; otherwise their rows are saved without an account.
   */
  importParsed: (rows: ParsedTransaction[], source: string, addAccounts: boolean) => { saved: number; skipped: number; accountsCreated: number };
  /** The reconcile streak for this user. */
  streak: StreakState;
  /** Saves a new streak state to the sync store. */
  saveStreak: (next: StreakState) => void;
  /** Returns true when the balance was merged into an existing account. */
  addAccount: (draft: Omit<Account, 'id'>) => boolean;
  /** Adds an empty bank account for a bank named in a pasted message, and returns its id. */
  addBankAccount: (bankName: string, accountNumber: string | null) => string;
  /** Saves the name, type and opening balance of an existing account. */
  updateAccount: (id: string, changes: Omit<Account, 'id'>) => void;
  /** Removes an account. Its transactions stay in the ledger. */
  removeAccount: (id: string) => void;
  saveBudget: (draft: Omit<Budget, 'id'>) => void;
  /** Saves several budgets at once, one after another, so none overwrites another. */
  saveBudgets: (drafts: Omit<Budget, 'id'>[]) => void;
  /** Unreadable pasted texts, newest first. */
  unparsed: UnparsedMessage[];
  /** Keeps pasted texts that could not be read. A text already kept is not kept twice. */
  addUnparsed: (bodies: string[]) => void;
  dismissUnparsed: (id: string) => void;
  removeBudget: (id: string) => void;
  addBill: (draft: Omit<StoredBill, 'id'>) => void;
  updateBill: (id: string, changes: Omit<StoredBill, 'id'>) => void;
  removeBill: (id: string) => void;
  /** Records a payment for the bill today and moves its due date on. */
  payBillNow: (id: string, today: Date) => void;
  /** Adds a goal and returns its id. */
  addGoal: (draft: Omit<Goal, 'id'>) => string;
  /** Saves the name, target and target date of a goal. Its savings are its contributions. */
  updateGoal: (id: string, changes: Omit<Goal, 'id'>) => void;
  removeGoal: (id: string) => void;
  /** Adds money to a goal. Contributions are never edited, only added or removed with the goal. */
  contributeToGoal: (goalId: string, amountPaise: number, date: Date) => void;
  /** Adds a holding and returns its id. */
  addHolding: (draft: Omit<StoredHolding, 'id'>) => string;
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
  addCustomTag: (draft: { label: string; emoji: string }, id?: string) => string | null;
  removeCustomTag: (id: string) => void;
  savingsRules: StoredSavingsRule[];
  sweeps: SweepRecord[];
  addSavingsRule: (draft: { name: string; type: SavingsRuleType; amountPaise: number; dayOfMonth?: number; percent?: number; goalId?: string | null }) => void;
  toggleSavingsRule: (id: string) => void;
  removeSavingsRule: (id: string) => void;
  /** Records any savings the rules have earned since last time. Returns the amount saved now. */
  applySavings: (now: Date) => number;
  friends: SplitFriend[];
  groups: SplitGroup[];
  splitExpenses: StoredSplitExpense[];
  settlements: SplitSettlement[];
  /** Returns an error message, or null when the friend was added. */
  addFriend: (name: string) => string | null;
  addGroup: (draft: Omit<SplitGroup, 'id'>) => void;
  removeGroup: (id: string) => void;
  /** Saves a bill split equally between `sharedWith`, or by `shares` (paise per person) when they differ. */
  addSplitExpense: (draft: Omit<StoredSplitExpense, 'id'>, shares?: Record<string, number>) => void;
  removeSplitExpenses: (ids: readonly string[]) => void;
  recordSettlement: (draft: Omit<SplitSettlement, 'id' | 'date'>) => void;
  loans: Loan[];
  addLoan: (draft: Omit<Loan, 'id' | 'isActive' | 'monthlyReconciledAt'>) => void;
  removeLoan: (id: string) => void;
  /** Sets the statement balance on a loan. Returns the adjustment (statement minus tracked), or null if the loan is missing. */
  reconcileLoan: (id: string, statementPaise: number, now: Date) => number | null;
}

const LedgerContext = createContext<Ledger | null>(null);


/** Writes a full row to the sync store and marks it for the next push. */
function writeRow(store: LocalStore, table: string, row: ServerRow) {
  store.upsertLocal(table, String(row.id), row, new Date());
}

/** Soft-deletes a row: keeps it with deleted_at set, so the deletion syncs too. */
function removeRow(store: LocalStore, table: string, id: string) {
  const existing = store.get(table, id);
  if (!existing) return;
  const now = new Date();
  store.upsertLocal(table, id, { ...existing.row, deleted_at: now.toISOString() }, now);
}

/** Soft-deletes a transaction's split and every one of its parts. */
function removeSplitRows(store: LocalStore, txnId: string) {
  for (const line of liveRows(store.rows('transaction_split_lines'))) {
    if (line.transaction_id === txnId) removeRow(store, 'transaction_split_lines', String(line.id));
  }
  removeRow(store, 'transaction_splits', txnId);
}

function accountNameOf(accounts: Account[], id: string | null): string {
  return accounts.find((a) => a.id === id)?.name ?? '';
}

/** Everything the store holds for the ledger, read back as app models. */
function readLedger(store: LocalStore) {
  return {
    accounts: accountsFromStore(store),
    txns: transactionsFromStore(store),
    splits: splitsFromRows(store.rows('transaction_splits'), store.rows('transaction_split_lines')),
    budgets: liveRows(store.rows('budgets')).map(budgetFromRow),
    unparsed: liveRows(store.rows('unparsed_messages')).map(unparsedFromRow),
    bills: liveRows(store.rows('recurring_bills')).map(billFromRow),
    goals: liveRows(store.rows('goals')).map(goalFromRow),
    contributions: liveRows(store.rows('goal_contributions')).map(contributionFromRow),
    holdings: liveRows(store.rows('investment_holdings')).map(holdingFromRow),
    sips: liveRows(store.rows('investment_sips')).map(sipFromRow),
    customCategories: liveRows(store.rows('categories')).map(categoryFromRow),
    customTags: liveRows(store.rows('tags')).map(tagFromRow),
    savingsRules: liveRows(store.rows('savings_rules')).map(savingsRuleFromRow),
    loans: liveRows(store.rows('loans')).map(loanFromRow),
    sweeps: store.rows('savings_sweeps').map(sweepFromRow),
    friends: liveRows(store.rows('split_friends')).map(friendFromRow),
    groups: liveRows(store.rows('split_groups')).map(groupFromRow),
    splitExpenses: liveRows(store.rows('split_expenses')).map(splitExpenseFromRow),
    settlements: liveRows(store.rows('split_settlements')).map(settlementFromRow),
    streak: streakFromRows(store.rows('streaks')),
  };
}

export function TransactionsProvider({ uid, children }: { uid: string; children: ReactNode }) {
  const sync = useSyncApi();
  const store = sync.store;
  const touch = sync.touch;

  // Re-read the store whenever a local write or a pull changed it.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const data = useMemo(() => readLedger(store), [store, sync.revision]);
  const { txns, splits, accounts, budgets, bills, goals, contributions, holdings, sips, unparsed } = data;
  const spend = useMemo(() => spendTxns(txns, splits), [txns, splits]);
  const { customCategories, customTags, savingsRules, loans, sweeps } = data;
  const { friends, groups, splitExpenses, settlements, streak } = data;


  const saveStreak = useCallback(
    (next: StreakState) => {
      const existing = store.rows('streaks')[0];
      const id = existing ? String(existing.id) : streakRowId(uid);
      writeRow(store, 'streaks', streakToRow(id, next));
      touch();
    },
    [store, touch, uid],
  );

  const addTxn = useCallback(
    (draft: Omit<Txn, 'id'>) => {
      const txn: Txn = { ...draft, id: newUuid() };
      writeRow(store, 'transactions', transactionToRow(txn, accountNameOf(accounts, txn.accountId)));
      touch();
    },
    [accounts, store, touch],
  );

  const updateTxn = useCallback(
    (id: string, changes: Partial<Omit<Txn, 'id'>>) => {
      const before = txns.find((t) => t.id === id);
      const stored = store.get('transactions', id);
      if (!before || !stored) return;
      const next: Txn = { ...before, ...changes, id };
      // The account may have been removed since. Its name is still on the stored row, so keep it.
      const accountName =
        next.accountId === before.accountId
          ? accountNameOf(accounts, next.accountId) || String(stored.row.account_name ?? '')
          : accountNameOf(accounts, next.accountId);
      writeRow(store, 'transactions', { ...stored.row, ...transactionToRow(next, accountName) });
      touch();
    },
    [accounts, txns, store, touch],
  );

  const removeTxn = useCallback(
    (id: string) => {
      for (const rowId of linkedIds(txns, id)) {
        removeSplitRows(store, rowId);
        removeRow(store, 'transactions', rowId);
      }
      touch();
    },
    [txns, store, touch],
  );

  const saveSplit = useCallback(
    (txnId: string, lines: readonly SplitLine[]) => {
      removeSplitRows(store, txnId);
      store.upsertLocal('transaction_splits', txnId, transactionSplitToRow(txnId), new Date());
      for (const line of lines) writeRow(store, 'transaction_split_lines', splitLineToRow(newUuid(), txnId, line));
      touch();
    },
    [store, touch],
  );

  const removeSplit = useCallback(
    (txnId: string) => {
      removeSplitRows(store, txnId);
      touch();
    },
    [store, touch],
  );

  const addTransfer = useCallback(
    (draft: { fromAccountId: string; toAccountId: string; amountPaise: number; occurredOn: Date; memo: string }) => {
      const ref = newUuid();
      const out: Txn = {
        id: newUuid(),
        type: 'transfer_out',
        amountPaise: draft.amountPaise,
        category: 'Transfer',
        payee: '',
        accountId: draft.fromAccountId,
        occurredOn: draft.occurredOn,
        memo: draft.memo,
        transferRef: ref,
      };
      const into: Txn = { ...out, id: newUuid(), type: 'transfer_in', accountId: draft.toAccountId };
      writeRow(store, 'transactions', transactionToRow(out, accountNameOf(accounts, out.accountId)));
      writeRow(store, 'transactions', transactionToRow(into, accountNameOf(accounts, into.accountId)));
      touch();
    },
    [accounts, store, touch],
  );

  const importParsed = useCallback(
    (rows: ParsedTransaction[], source: string, addAccounts: boolean) => {
      const plan = planImport(rows, txns, accounts);
      const newAccounts = addAccounts ? plan.newAccounts : [];
      const list = [...accounts];
      for (const na of newAccounts) {
        const account: Account = {
          id: newUuid(),
          name: `${na.bankName} ${na.accountNumber}`,
          type: na.accountType,
          openingPaise: 0,
          bankName: na.bankName,
          accountNumber: na.accountNumber,
        };
        list.push(account);
        writeRow(store, 'accounts', accountToRow(account));
      }
      for (const t of plan.fresh) {
        const account = findAccount(list, t.bankName, t.accountNumber);
        const txn: Txn = { ...importDraft(t, source, account?.id ?? null), id: newUuid() };
        writeRow(store, 'transactions', transactionToRow(txn, accountNameOf(list, txn.accountId)));
      }
      touch();
      return { saved: plan.fresh.length, skipped: plan.duplicates.length, accountsCreated: newAccounts.length };
    },
    [accounts, txns, store, touch],
  );

  const addAccount = useCallback(
    (draft: Omit<Account, 'id'>) => {
      const result = upsertAccount(accounts, draft, newUuid());
      for (const next of result.accounts) {
        const before = accounts.find((a) => a.id === next.id);
        if (!before || before.name !== next.name || before.type !== next.type || before.openingPaise !== next.openingPaise) {
          writeRow(store, 'accounts', accountToRow(next));
        }
      }
      touch();
      return result.merged;
    },
    [accounts, store, touch],
  );

  const addBankAccount = useCallback(
    (bankName: string, accountNumber: string | null) => {
      const id = newUuid();
      const name = accountNumber ? `${bankName} ${accountNumber}` : bankName;
      writeRow(store, 'accounts', accountToRow({ id, name, type: 'bank', openingPaise: 0, bankName, accountNumber }));
      touch();
      return id;
    },
    [store, touch],
  );

  const updateAccount = useCallback(
    (id: string, changes: Omit<Account, 'id'>) => {
      writeRow(store, 'accounts', accountToRow({ ...changes, id }));
      touch();
    },
    [store, touch],
  );

  const removeAccount = useCallback(
    (id: string) => {
      removeRow(store, 'accounts', id);
      touch();
    },
    [store, touch],
  );

  const saveBudget = useCallback(
    (draft: Omit<Budget, 'id'>) => {
      for (const next of upsertBudget(budgets, draft, newUuid())) {
        const before = budgets.find((b) => b.id === next.id);
        if (!before || before.limitPaise !== next.limitPaise || before.categoryName !== next.categoryName) {
          writeRow(store, 'budgets', budgetToRow(next));
        }
      }
      touch();
    },
    [budgets, store, touch],
  );

  const saveBudgets = useCallback(
    (drafts: Omit<Budget, 'id'>[]) => {
      let list = budgets;
      for (const draft of drafts) {
        const next = upsertBudget(list, draft, newUuid());
        for (const b of next) {
          const before = list.find((o) => o.id === b.id);
          if (!before || before.limitPaise !== b.limitPaise || before.categoryName !== b.categoryName) {
            writeRow(store, 'budgets', budgetToRow(b));
          }
        }
        list = next;
      }
      touch();
    },
    [budgets, store, touch],
  );

  const addUnparsed = useCallback(
    (bodies: string[]) => {
      const kept = new Set(unparsed.map((m) => m.body));
      for (const body of bodies) {
        if (kept.has(body)) continue;
        kept.add(body);
        const id = newUuid();
        writeRow(store, 'unparsed_messages', unparsedToRow({ id, body, receivedAt: new Date() }));
      }
      touch();
    },
    [unparsed, store, touch],
  );

  const dismissUnparsed = useCallback(
    (id: string) => {
      // The text is blanked as well as deleted, so it does not stay on the phone or the server.
      const existing = store.get('unparsed_messages', id);
      if (existing) {
        const now = new Date();
        store.upsertLocal('unparsed_messages', id, { ...existing.row, body: '', deleted_at: now.toISOString() }, now);
      }
      touch();
    },
    [store, touch],
  );

  const removeBudget = useCallback(
    (id: string) => {
      removeRow(store, 'budgets', id);
      touch();
    },
    [store, touch],
  );

  const addBill = useCallback(
    (draft: Omit<StoredBill, 'id'>) => {
      const bill: StoredBill = { ...draft, id: newUuid() };
      writeRow(store, 'recurring_bills', billToRow(bill, accountNameOf(accounts, bill.accountId)));
      touch();
    },
    [accounts, store, touch],
  );

  const updateBill = useCallback(
    (id: string, changes: Omit<StoredBill, 'id'>) => {
      const bill: StoredBill = { ...changes, id };
      writeRow(store, 'recurring_bills', billToRow(bill, accountNameOf(accounts, bill.accountId)));
      touch();
    },
    [accounts, store, touch],
  );

  const removeBill = useCallback(
    (id: string) => {
      removeRow(store, 'recurring_bills', id);
      touch();
    },
    [store, touch],
  );

  const payBillNow = useCallback(
    (id: string, today: Date) => {
      const bill = bills.find((b) => b.id === id);
      if (!bill) return;
      const payment = payBill(bill, today);
      if (payment.expense) {
        const txn: Txn = { ...payment.expense, id: newUuid() };
        writeRow(store, 'transactions', transactionToRow(txn, accountNameOf(accounts, txn.accountId)));
      }
      const moved: StoredBill = { ...bill, nextDue: payment.nextDue };
      writeRow(store, 'recurring_bills', billToRow(moved, accountNameOf(accounts, moved.accountId)));
      touch();
    },
    [bills, accounts, store, touch],
  );

  const addGoal = useCallback(
    (draft: Omit<Goal, 'id'>): string => {
      const id = newUuid();
      writeRow(store, 'goals', goalToRow({ ...draft, id }));
      touch();
      return id;
    },
    [store, touch],
  );

  const updateGoal = useCallback(
    (id: string, changes: Omit<Goal, 'id'>) => {
      writeRow(store, 'goals', goalToRow({ ...changes, id }));
      touch();
    },
    [store, touch],
  );

  const removeGoal = useCallback(
    (id: string) => {
      removeRow(store, 'goals', id);
      for (const c of contributions) {
        if (c.goalId === id) removeRow(store, 'goal_contributions', c.id);
      }
      touch();
    },
    [contributions, store, touch],
  );

  const contributeToGoal = useCallback(
    (goalId: string, amountPaise: number, date: Date) => {
      writeRow(store, 'goal_contributions', contributionToRow({ id: newUuid(), goalId, amountPaise, date }));
      touch();
    },
    [store, touch],
  );

  const addHolding = useCallback(
    (draft: Omit<StoredHolding, 'id'>) => {
      const id = newUuid();
      writeRow(store, 'investment_holdings', holdingToRow({ ...draft, id }));
      touch();
      return id;
    },
    [store, touch],
  );

  const updateHolding = useCallback(
    (id: string, changes: Omit<StoredHolding, 'id'>) => {
      writeRow(store, 'investment_holdings', holdingToRow({ ...changes, id }));
      touch();
    },
    [store, touch],
  );

  const removeHolding = useCallback(
    (id: string) => {
      removeRow(store, 'investment_holdings', id);
      touch();
    },
    [store, touch],
  );

  const addSip = useCallback(
    (draft: Omit<StoredSip, 'id'>) => {
      writeRow(store, 'investment_sips', sipToRow({ ...draft, id: newUuid() }));
      touch();
    },
    [store, touch],
  );

  const updateSip = useCallback(
    (id: string, changes: Omit<StoredSip, 'id'>) => {
      writeRow(store, 'investment_sips', sipToRow({ ...changes, id }));
      touch();
    },
    [store, touch],
  );

  const removeSip = useCallback(
    (id: string) => {
      removeRow(store, 'investment_sips', id);
      touch();
    },
    [store, touch],
  );

  const markSipPaid = useCallback(
    (id: string) => {
      const sip = sips.find((s) => s.id === id);
      if (!sip) return;
      writeRow(store, 'investment_sips', sipToRow({ ...sip, nextDate: advanceSipDate(sip.nextDate, sip.frequency) }));
      touch();
    },
    [sips, store, touch],
  );

  const addCustomCategoryAction = useCallback(
    (draft: { name: string; type: CategoryType }) => {
      const result = addCustomCategory(customCategories, draft, newUuid());
      if (!result.ok) return result.error;
      const added = result.categories[result.categories.length - 1];
      writeRow(store, 'categories', categoryToRow(added));
      touch();
      return null;
    },
    [customCategories, store, touch],
  );

  const removeCustomCategory = useCallback(
    (id: string) => {
      removeRow(store, 'categories', id);
      touch();
    },
    [store, touch],
  );

  const addCustomTagAction = useCallback(
    (draft: { label: string; emoji: string }, id = newUuid()) => {
      const result = addCustomTag(customTags, draft, id);
      if (!result.ok) return result.error;
      writeRow(store, 'tags', tagToRow(result.tags[result.tags.length - 1]));
      touch();
      return null;
    },
    [customTags, store, touch],
  );

  const removeCustomTag = useCallback(
    (id: string) => {
      removeRow(store, 'tags', id);
      touch();
    },
    [store, touch],
  );

  const addSavingsRule = useCallback(
    (draft: { name: string; type: SavingsRuleType; amountPaise: number; dayOfMonth?: number; percent?: number; goalId?: string | null }) => {
      const rule: StoredSavingsRule = {
        ...draft,
        id: newUuid(),
        active: true,
        createdAt: new Date(),
        goalId: draft.goalId ?? null,
      };
      writeRow(store, 'savings_rules', savingsRuleToRow(rule));
      touch();
    },
    [store, touch],
  );

  const toggleSavingsRule = useCallback(
    (id: string) => {
      const rule = savingsRules.find((r) => r.id === id);
      if (!rule) return;
      writeRow(store, 'savings_rules', savingsRuleToRow({ ...rule, active: !rule.active }));
      touch();
    },
    [savingsRules, store, touch],
  );

  const removeSavingsRule = useCallback(
    (id: string) => {
      removeRow(store, 'savings_rules', id);
      touch();
    },
    [store, touch],
  );

  const applySavings = useCallback(
    (now: Date) => {
      // Sweeps already in the store (from this device or another) are never recorded again.
      const applied = new Set(sweeps.map((s) => s.key));
      const pending = pendingSweeps(savingsRules, cashEntriesFrom(txns), applied, now);
      if (pending.length === 0) return 0;
      const goalIds = new Set(goals.map((g) => g.id));
      const saved = recordSweeps(store, pending, goalIds, now);
      touch();
      return saved;
    },
    [txns, savingsRules, sweeps, goals, store, touch],
  );

  const addFriendAction = useCallback(
    (name: string) => {
      const result = addFriend(friends, name, newUuid());
      if (!result.ok) return result.error;
      writeRow(store, 'split_friends', friendToRow(result.friends[result.friends.length - 1]));
      touch();
      return null;
    },
    [friends, store, touch],
  );

  const addGroup = useCallback(
    (draft: Omit<SplitGroup, 'id'>) => {
      writeRow(store, 'split_groups', groupToRow({ ...draft, id: newUuid() }));
      touch();
    },
    [store, touch],
  );

  const removeGroup = useCallback(
    (id: string) => {
      // The group's expenses and settlements go with it, so they are soft-deleted too.
      removeRow(store, 'split_groups', id);
      for (const e of splitExpenses) {
        if (e.groupId === id) removeRow(store, 'split_expenses', e.id);
      }
      for (const s of settlements) {
        if (s.groupId === id) removeRow(store, 'split_settlements', s.id);
      }
      touch();
    },
    [splitExpenses, settlements, store, touch],
  );

  const addSplitExpense = useCallback(
    (draft: Omit<StoredSplitExpense, 'id'>, shares?: Record<string, number>) => {
      // A row can only hold an equal split, so an uneven bill is one row per person. See billsFrom.
      const parts = shares ? Object.entries(shares).map(([id, paise]) => ({ amountPaise: paise, sharedWith: [id] })) : [{}];
      for (const part of parts) writeRow(store, 'split_expenses', splitExpenseToRow({ ...draft, ...part, id: newUuid() }));
      touch();
    },
    [store, touch],
  );

  const removeSplitExpenses = useCallback(
    (ids: readonly string[]) => {
      for (const id of ids) removeRow(store, 'split_expenses', id);
      touch();
    },
    [store, touch],
  );

  const recordSettlement = useCallback(
    (draft: Omit<SplitSettlement, 'id' | 'date'>) => {
      writeRow(store, 'split_settlements', settlementToRow({ ...draft, id: newUuid(), date: new Date() }));
      touch();
    },
    [store, touch],
  );

  const addLoan = useCallback(
    (draft: Omit<Loan, 'id' | 'isActive' | 'monthlyReconciledAt'>) => {
      writeRow(store, 'loans', loanToRow({ ...draft, id: newUuid(), isActive: true, monthlyReconciledAt: null }));
      touch();
    },
    [store, touch],
  );

  const removeLoan = useCallback(
    (id: string) => {
      removeRow(store, 'loans', id);
      touch();
    },
    [store, touch],
  );

  const reconcileLoanAction = useCallback(
    (id: string, statementPaise: number, now: Date) => {
      const loan = loans.find((l) => l.id === id);
      if (!loan) return null;
      const result = reconcileLoan(loan, statementPaise, now);
      writeRow(
        store,
        'loans',
        loanToRow({ ...loan, outstandingPaise: result.outstandingPaise, monthlyReconciledAt: result.monthlyReconciledAt }),
      );
      touch();
      return result.adjustmentPaise;
    },
    [loans, store, touch],
  );

  const value = useMemo<Ledger>(
    () => ({
      uid,
      txns,
      accounts,
      streak,
      saveStreak,
      splits,
      spend,
      saveSplit,
      removeSplit,
      budgets,
      bills,
      goals,
      contributions,
      holdings,
      sips,
      addTxn,
      updateTxn,
      removeTxn,
      addTransfer,
      importParsed,
      addAccount,
      addBankAccount,
      updateAccount,
      removeAccount,
      saveBudget,
      saveBudgets,
      unparsed,
      addUnparsed,
      dismissUnparsed,
      removeBudget,
      addBill,
      updateBill,
      removeBill,
      payBillNow,
      addGoal,
      updateGoal,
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
      savingsRules,
      sweeps,
      addSavingsRule,
      toggleSavingsRule,
      removeSavingsRule,
      applySavings,
      friends,
      groups,
      splitExpenses,
      settlements,
      addFriend: addFriendAction,
      addGroup,
      removeGroup,
      addSplitExpense,
      removeSplitExpenses,
      recordSettlement,
      loans,
      addLoan,
      removeLoan,
      reconcileLoan: reconcileLoanAction,
    }),
    [
      txns,
      accounts,
      budgets,
      bills,
      goals,
      contributions,
      holdings,
      sips,
      addTxn,
      updateTxn,
      removeTxn,
      addTransfer,
      importParsed,
      addAccount,
      addBankAccount,
      updateAccount,
      removeAccount,
      saveBudget,
      saveBudgets,
      unparsed,
      addUnparsed,
      dismissUnparsed,
      removeBudget,
      addBill,
      updateBill,
      removeBill,
      payBillNow,
      addGoal,
      updateGoal,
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
      addCustomCategoryAction,
      removeCustomCategory,
      addCustomTagAction,
      removeCustomTag,
      savingsRules,
      sweeps,
      addSavingsRule,
      toggleSavingsRule,
      removeSavingsRule,
      applySavings,
      friends,
      groups,
      splitExpenses,
      settlements,
      addFriendAction,
      addGroup,
      removeGroup,
      addSplitExpense,
      removeSplitExpenses,
      recordSettlement,
      loans,
      addLoan,
      removeLoan,
      reconcileLoanAction,
      saveStreak,
      streak,
      splits,
      spend,
      saveSplit,
      removeSplit,
      uid,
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
