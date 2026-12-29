/**
 * Pure logic behind the Activity and Home screens. Ported from the Flutter
 * activity and home providers; kept free of React so it can be tested directly.
 */

/**
 * A transfer is two rows, as in the Flutter app: transfer_out in the account the
 * money leaves, and transfer_in in the account it reaches. They share a transferRef.
 */
export type TxnType = 'expense' | 'income' | 'transfer_out' | 'transfer_in';

export interface Txn {
  id: string;
  type: TxnType;
  /** Integer paise, always positive. The type says whether it is money in or out. */
  amountPaise: number;
  category: string;
  payee: string;
  /** The account the money moved through, or null when none was chosen. */
  accountId: string | null;
  /** A built-in or user tag id, or null when no tag was chosen. */
  tagId?: string | null;
  occurredOn: Date;
  /** Free text the user typed, or empty. */
  memo?: string;
  /** Shared by the two rows of a transfer, or null for other transactions. */
  transferRef?: string | null;
  /** Where an imported row came from: the message, email or statement id. Used for dedup. */
  sourceEmailId?: string | null;
  /** The UPI reference from an imported row, used for dedup. */
  upiRef?: string | null;
  /** How the money moved, e.g. 'upi' or 'neft'. From the import parsers. */
  instrumentType?: string | null;
  /** The account number the row was read from, e.g. "XX4394". */
  cardNumber?: string | null;
  /** Import channel: 'sms' | 'email' | 'statement', or null when typed in by hand. */
  source?: string | null;
  /** True for EMI or auto-debit rows from an import. */
  isRecurring?: boolean;
}

/**
 * The effect on a balance in paise: money in is positive, money out negative.
 * Transfers count as the Flutter app counts them: transfer_in as money in, and
 * transfer_out as money out. Across all accounts a transfer nets to zero.
 */
export function signedPaise(t: Pick<Txn, 'type' | 'amountPaise'>): number {
  return isMoneyIn(t) ? t.amountPaise : -t.amountPaise;
}

/** True when the row brings money into its account, so lists show it as a credit. */
export function isMoneyIn(t: Pick<Txn, 'type'>): boolean {
  return t.type === 'income' || t.type === 'transfer_in';
}

/** The rows to remove with transaction `id`: the row itself, or both rows of a transfer. */
export function linkedIds(txns: readonly Txn[], id: string): string[] {
  const txn = txns.find((t) => t.id === id);
  if (!txn) return [];
  if (!txn.transferRef) return [id];
  return txns.filter((t) => t.transferRef === txn.transferRef).map((t) => t.id);
}

/**
 * True when nobody has said what the money was for. The imports use "Other"
 * when they cannot tell, so that counts too. A transfer needs no category.
 */
export function isUncategorized(t: Pick<Txn, 'type' | 'category'>): boolean {
  if (t.type === 'transfer_in' || t.type === 'transfer_out') return false;
  return ['', 'other', 'others'].includes(t.category.trim().toLowerCase());
}

export const ACTIVITY_FILTERS = ['All', 'Food', 'Travel', 'Bills', 'EMI', 'Shopping', 'Others'] as const;
export type ActivityFilter = (typeof ACTIVITY_FILTERS)[number];

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

/** Filters by category and free-text search, newest first. */
export function filterTxns(txns: readonly Txn[], filter: ActivityFilter, query: string): Txn[] {
  const q = query.trim().toLowerCase();
  return txns
    // The Flutter app matches a chip by containing its name, so "Food" catches "Food & Drink".
    .filter((t) => filter === 'All' || t.category.includes(filter))
    .filter((t) => q === '' || t.payee.toLowerCase().includes(q) || t.category.toLowerCase().includes(q))
    .sort((a, b) => b.occurredOn.getTime() - a.occurredOn.getTime());
}

/** Section heading such as "JUNE 2026". */
export function monthLabel(d: Date): string {
  return `${MONTHS[d.getMonth()].toUpperCase()} ${d.getFullYear()}`;
}

export interface MonthSection {
  label: string;
  items: Txn[];
}

/** Groups an already-sorted list into consecutive month sections. */
export function groupByMonth(sorted: readonly Txn[]): MonthSection[] {
  const sections: MonthSection[] = [];
  for (const t of sorted) {
    const label = monthLabel(t.occurredOn);
    const last = sections[sections.length - 1];
    if (last && last.label === label) {
      last.items.push(t);
    } else {
      sections.push({ label, items: [t] });
    }
  }
  return sections;
}

export interface MonthTotals {
  incomePaise: number;
  expensePaise: number;
}

/** Money in and out for the calendar month containing `now`. Transfers between accounts are neither. */
export function monthTotals(txns: readonly Txn[], now: Date): MonthTotals {
  let incomePaise = 0;
  let expensePaise = 0;
  for (const t of txns) {
    const inMonth =
      t.occurredOn.getFullYear() === now.getFullYear() && t.occurredOn.getMonth() === now.getMonth();
    if (!inMonth) continue;
    if (t.type === 'income') incomePaise += t.amountPaise;
    else if (t.type === 'expense') expensePaise += t.amountPaise;
  }
  return { incomePaise, expensePaise };
}
