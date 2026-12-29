/**
 * Account balances. Ported from accounts_view_model.dart.
 *
 * The stored opening balance is adjusted by every transaction linked to the
 * account. For a credit card the balance is what is owed, so a spend raises it
 * and a credit lowers it. For cash and bank accounts it works the other way.
 */
import { signedPaise, type Txn } from './activity';

export type AccountType = 'cash' | 'bank' | 'credit_card';

export interface Account {
  id: string;
  name: string;
  type: AccountType;
  /** The bank the account belongs to, e.g. "Axis". Set when the account is created from an import. */
  bankName?: string | null;
  /** The account number, e.g. "XX4394". Set when the account is created from an import. */
  accountNumber?: string | null;
  /** Integer paise. For a credit card, the amount already owed when the account was added. */
  openingPaise: number;
}

/** The last four digits of a stored number such as "XX4394", or blank. */
export function lastFour(accountNumber: string | null | undefined): string {
  return (accountNumber ?? '').replace(/\D/g, '').slice(-4);
}

/**
 * The number to store when the user types `digits` in the last-four box. An
 * unchanged box keeps the stored number, which imports match on as it is.
 */
export function accountNumberFor(digits: string, before: string | null | undefined): string | null {
  if (digits === lastFour(before)) return before ?? null;
  return digits === '' ? null : `XX${digits}`;
}

export interface AccountSummary {
  account: Account;
  currentPaise: number;
  totalExpensePaise: number;
}

export interface AccountsState {
  /** Sorted cash, then bank, then credit card. */
  accounts: AccountSummary[];
  assetsPaise: number;
  liabilitiesPaise: number;
  totalPaise: number;
  totalExpensePaise: number;
}

export const ACCOUNT_TYPES: AccountType[] = ['cash', 'bank', 'credit_card'];

export const ACCOUNT_TYPE_LABEL: Record<AccountType, string> = {
  cash: 'CASH',
  bank: 'BANK',
  credit_card: 'CREDIT CARD',
};

function balanceEffect(t: Txn, type: AccountType): number {
  // A credit card's balance is what it owes, so money in reduces it.
  const effect = signedPaise(t);
  return type === 'credit_card' ? -effect : effect;
}

export function accountsState(accounts: readonly Account[], txns: readonly Txn[]): AccountsState {
  const byId = new Map(accounts.map((a) => [a.id, a]));
  const deltas = new Map<string, number>();
  const expenses = new Map<string, number>();
  let totalExpensePaise = 0;

  for (const t of txns) {
    if (t.type === 'expense') totalExpensePaise += t.amountPaise;
    if (!t.accountId) continue;
    const acc = byId.get(t.accountId);
    if (!acc) continue;
    deltas.set(acc.id, (deltas.get(acc.id) ?? 0) + balanceEffect(t, acc.type));
    if (t.type === 'expense') expenses.set(acc.id, (expenses.get(acc.id) ?? 0) + t.amountPaise);
  }

  let assetsPaise = 0;
  let liabilitiesPaise = 0;
  const summaries: AccountSummary[] = accounts.map((acc) => {
    const currentPaise = acc.openingPaise + (deltas.get(acc.id) ?? 0);
    if (acc.type === 'credit_card') liabilitiesPaise += currentPaise;
    else assetsPaise += currentPaise;
    return { account: acc, currentPaise, totalExpensePaise: expenses.get(acc.id) ?? 0 };
  });

  summaries.sort((a, b) => ACCOUNT_TYPES.indexOf(a.account.type) - ACCOUNT_TYPES.indexOf(b.account.type));

  return {
    accounts: summaries,
    assetsPaise,
    liabilitiesPaise,
    totalPaise: assetsPaise - liabilitiesPaise,
    totalExpensePaise,
  };
}

export interface AccountUpsert {
  accounts: Account[];
  /** True when an existing account with the same name and type received the balance. */
  merged: boolean;
}

/**
 * Adds an account. If one already exists with the same name (ignoring case and
 * spaces) and type, its opening balance is topped up instead of duplicating it.
 */
export function upsertAccount(accounts: readonly Account[], draft: Omit<Account, 'id'>, newId: string): AccountUpsert {
  const key = draft.name.trim().toLowerCase();
  const match = accounts.find((a) => a.type === draft.type && a.name.trim().toLowerCase() === key);
  if (match) {
    return {
      accounts: accounts.map((a) => (a === match ? { ...a, openingPaise: a.openingPaise + draft.openingPaise } : a)),
      merged: true,
    };
  }
  return { accounts: [...accounts, { ...draft, id: newId }], merged: false };
}
