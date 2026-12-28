const REMINDER_HOUR = 21;

/**
 * When the next reminder to reconcile is due: 9 PM today, or 9 PM tomorrow when
 * the user has already reconciled today or 9 PM has passed.
 */
export function nextReminder(now: Date, reconciledToday: boolean): Date {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate(), REMINDER_HOUR);
  if (!reconciledToday && today > now) return today;
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, REMINDER_HOUR);
}
