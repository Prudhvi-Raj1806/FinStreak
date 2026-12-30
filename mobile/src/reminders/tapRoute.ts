/** Ids the reminders use. They must match reminder.ts and billNotifications.ts. */
export const RECONCILE_REMINDER_ID = 'reconcile-reminder';
export const BILL_REMINDER_PREFIX = 'bill-reminder:';

/**
 * The screen to open when a reminder is tapped, or null for a notification the
 * app does not know. The 9 PM reminder opens Reconcile; a bill or EMI reminder
 * opens Recurring payments, where the bill is.
 */
export function routeForNotification(identifier: string): string | null {
  if (identifier === RECONCILE_REMINDER_ID) return '/reconcile';
  if (identifier.startsWith(BILL_REMINDER_PREFIX)) return '/recurring';
  return null;
}
