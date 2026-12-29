import type { BillReminderPlan } from './billReminders';

/** Notifications are not scheduled on the web. */
export async function syncBillReminders(_plans: BillReminderPlan[]): Promise<void> {}
