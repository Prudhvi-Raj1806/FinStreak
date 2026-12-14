/** Calendar day with the time of day removed. */
export function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

/**
 * Adds months to a date, keeping the day where possible. If the target month is
 * shorter, the day is clamped to its last day (31 Jan + 1 month → 28/29 Feb).
 */
export function addMonthsClamped(date: Date, months: number): Date {
  const target = date.getMonth() + months;
  const year = date.getFullYear() + Math.floor(target / 12);
  const month = ((target % 12) + 12) % 12;
  const lastDay = new Date(year, month + 1, 0).getDate();
  const day = Math.min(date.getDate(), lastDay);
  return new Date(year, month, day, date.getHours(), date.getMinutes());
}

export function addDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days, date.getHours(), date.getMinutes());
}
