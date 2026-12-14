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

export function sortedByDue(bills: RecurringBill[]): RecurringBill[] {
  return [...bills].sort((a, b) => a.nextDue.getTime() - b.nextDue.getTime());
}
