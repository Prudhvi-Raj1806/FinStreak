import { addDays, startOfDay } from '@/domain/dates';
import { formatRupees } from '@/domain/money';
import type { StoredBill } from '@/domain/recurring';

/**
 * Bill and EMI reminders: what to remind about and when. Pure, so it can be
 * tested without notifications. Ported from the Flutter reminder planner: one
 * reminder the day before a bill is due, at 9 AM, or on the day itself when it
 * is due today. Reminders whose time has already passed are left out.
 */
export interface BillReminderPlan {
  /** Stable per bill and due date, so a re-plan never double-schedules. */
  key: string;
  at: Date;
  title: string;
  body: string;
}

const REMINDER_HOUR = 9;

function atHour(day: Date): Date {
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), REMINDER_HOUR, 0, 0, 0);
}

export function planBillReminders(bills: StoredBill[], now: Date): BillReminderPlan[] {
  const today = startOfDay(now);
  const out: BillReminderPlan[] = [];
  for (const bill of bills) {
    if (!bill.active) continue;
    const due = startOfDay(bill.nextDue);
    const dueToday = due.getTime() === today.getTime();
    const at = dueToday ? atHour(today) : atHour(addDays(due, -1));
    const when = dueToday ? 'due today' : 'due tomorrow';
    if (at.getTime() <= now.getTime()) continue;
    if (due.getTime() < today.getTime()) continue;
    out.push({
      key: `bill:${bill.id}:${due.getFullYear()}-${due.getMonth() + 1}-${due.getDate()}`,
      at,
      title: `${bill.name} ${formatRupees(bill.amountPaise)} ${when}`,
      body: 'Keep enough balance in the account it is paid from.',
    });
  }
  return out;
}
