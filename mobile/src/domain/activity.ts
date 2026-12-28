/**
 * Pure logic behind the Activity and Home screens. Ported from the Flutter
 * activity and home providers; kept free of React so it can be tested directly.
 */

export type TxnType = 'expense' | 'income';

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
}

export const ACTIVITY_FILTERS = ['All', 'Food', 'Travel', 'EMI', 'Shopping', 'Others'] as const;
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

/** Money in and out for the calendar month containing `now`. */
export function monthTotals(txns: readonly Txn[], now: Date): MonthTotals {
  let incomePaise = 0;
  let expensePaise = 0;
  for (const t of txns) {
    const inMonth =
      t.occurredOn.getFullYear() === now.getFullYear() && t.occurredOn.getMonth() === now.getMonth();
    if (!inMonth) continue;
    if (t.type === 'income') incomePaise += t.amountPaise;
    else expensePaise += t.amountPaise;
  }
  return { incomePaise, expensePaise };
}
