import type { Txn } from './activity';
import { addDays, addMonthsClamped, startOfDay } from './dates';

export type RecurringFrequency = 'weekly' | 'monthly' | 'quarterly' | 'yearly';

export interface RecurringBill {
  id: string;
  name: string;
  amountPaise: number;
  frequency: RecurringFrequency;
  nextDue: Date;
  active: boolean;
}

export type DueStatus = 'overdue' | 'dueSoon' | 'upcoming' | 'paused';

/** Due date after one payment. */
export function advanceDue(due: Date, frequency: RecurringFrequency): Date {
  switch (frequency) {
    case 'weekly':
      return addDays(due, 7);
    case 'monthly':
      return addMonthsClamped(due, 1);
    case 'quarterly':
      return addMonthsClamped(due, 3);
    case 'yearly':
      return addMonthsClamped(due, 12);
  }
}

/** Monthly cost of one bill in paise (weekly ≈ 52/12 payments a month). */
export function monthlyEquivalent(amountPaise: number, frequency: RecurringFrequency): number {
  switch (frequency) {
    case 'weekly':
      return Math.round((amountPaise * 52) / 12);
    case 'monthly':
      return amountPaise;
    case 'quarterly':
      return Math.round(amountPaise / 3);
    case 'yearly':
      return Math.round(amountPaise / 12);
  }
}

export function monthlyTotal(bills: RecurringBill[]): number {
  return bills.reduce(
    (sum, b) => (b.active ? sum + monthlyEquivalent(b.amountPaise, b.frequency) : sum),
    0,
  );
}

/** Overdue if the due day has passed; due soon within `soonDays` days. */
export function statusOf(bill: RecurringBill, now: Date, soonDays = 7): DueStatus {
  if (!bill.active) return 'paused';
  const today = startOfDay(now);
  const due = startOfDay(bill.nextDue);
  if (due < today) return 'overdue';
  if (due <= addDays(today, soonDays)) return 'dueSoon';
  return 'upcoming';
}

export function sortedByDue<T extends RecurringBill>(bills: T[]): T[] {
  return [...bills].sort((a, b) => a.nextDue.getTime() - b.nextDue.getTime());
}

/** A bill as the app stores it: the schedule plus the category and account it is paid from. */
export interface StoredBill extends RecurringBill {
  categoryName: string;
  /** Account to record payments against. Null means payments are not recorded as transactions. */
  accountId: string | null;
}

export interface BillPayment {
  nextDue: Date;
  /** The expense to record, or null when the bill has no account. */
  expense: Omit<Txn, 'id'> | null;
}

/**
 * Marks a bill paid today. Records an expense against the bill's account when it
 * has one, and moves the due date on by one period. Ported from
 * RecurringActions.markPaid.
 */
export function payBill(bill: StoredBill, today: Date): BillPayment {
  const expense: Omit<Txn, 'id'> | null =
    bill.accountId === null
      ? null
      : {
          type: 'expense',
          amountPaise: bill.amountPaise,
          category: bill.categoryName,
          payee: bill.name,
          accountId: bill.accountId,
          occurredOn: today,
        };
  return { nextDue: advanceDue(bill.nextDue, bill.frequency), expense };
}

/** One card in Activity's "Recurring Payments" row. */
export interface RecurringCardItem {
  key: string;
  name: string;
  description: string;
  /** The date of the next payment, or null when only past debits are known. */
  nextDue: Date | null;
}

const FREQUENCY_LABEL: Record<RecurringFrequency, string> = {
  weekly: 'Weekly',
  monthly: 'Monthly',
  quarterly: 'Quarterly',
  yearly: 'Yearly',
};

/**
 * The active bills, soonest first, then each payee with an imported EMI or
 * auto-debit, as the Flutter app lists them. A name is shown once.
 */
export function recurringCards(
  bills: readonly RecurringBill[],
  txns: readonly Txn[],
  accountName: (id: string | null) => string,
): RecurringCardItem[] {
  const cards: RecurringCardItem[] = [];
  const seen = new Set<string>();
  const add = (card: RecurringCardItem) => {
    const name = card.name.trim().toLowerCase();
    if (seen.has(name)) return;
    seen.add(name);
    cards.push(card);
  };
  for (const b of bills.filter((x) => x.active).sort((x, y) => x.nextDue.getTime() - y.nextDue.getTime())) {
    add({ key: b.id, name: b.name, description: `Recurring · ${FREQUENCY_LABEL[b.frequency]}`, nextDue: b.nextDue });
  }
  for (const t of txns) {
    if (!t.isRecurring || t.type !== 'expense') continue;
    const account = accountName(t.accountId);
    add({ key: t.id, name: t.payee || t.category, description: account ? `Recurring · ${account}` : 'Recurring', nextDue: null });
  }
  return cards;
}
