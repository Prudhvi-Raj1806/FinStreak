import type { Txn } from './activity';
import { spendBy, SpendLine } from './spend';
import { startOfDay } from './dates';

/** One spending row. A split transaction has one row per part, all with its transaction id. */
export interface SpendRow {
  transactionId: string;
  type: string;
  date: Date;
  categoryId: string;
  categoryName: string;
  paise: number;
  payee: string;
  tag?: string | null;
}

/** A period. `end` is exclusive. */
export interface ReportRange {
  start: Date;
  end: Date;
}

export type ReportPeriod = 'thisWeek' | 'thisMonth' | 'lastMonth' | 'last3Months' | 'thisYear' | 'custom';

export function rangeFor(period: ReportPeriod, now: Date, custom?: ReportRange): ReportRange {
  const y = now.getFullYear();
  const m = now.getMonth();
  switch (period) {
    case 'thisWeek': {
      // Weeks start on Monday, as in the app's calendar.
      const monday = now.getDate() - ((now.getDay() + 6) % 7);
      return { start: new Date(y, m, monday), end: new Date(y, m, monday + 7) };
    }
    case 'thisMonth':
      return { start: new Date(y, m, 1), end: new Date(y, m + 1, 1) };
    case 'lastMonth':
      return { start: new Date(y, m - 1, 1), end: new Date(y, m, 1) };
    case 'last3Months':
      return { start: new Date(y, m - 2, 1), end: new Date(y, m + 1, 1) };
    case 'thisYear':
      return { start: new Date(y, 0, 1), end: new Date(y + 1, 0, 1) };
    case 'custom':
      return custom ?? { start: new Date(y, m, 1), end: new Date(y, m + 1, 1) };
  }
}

/** Custom range from two inclusive calendar dates, in either order. */
export function customRange(from: Date, to: Date): ReportRange {
  const a = startOfDay(from);
  const b = startOfDay(to);
  const first = a > b ? b : a;
  const last = a > b ? a : b;
  return { start: first, end: new Date(last.getFullYear(), last.getMonth(), last.getDate() + 1) };
}

const DAY_MS = 86_400_000;

/** Whole calendar days between two midnights, whatever the clocks did in between. */
function daysBetween(a: Date, b: Date): number {
  return Math.round((b.getTime() - a.getTime()) / DAY_MS);
}

/**
 * The period just before this one, for "vs last period". While the current period
 * is still running, only as many days as have passed are compared, so the 5th of
 * the month is not set against a whole earlier month.
 */
export function previousRange(period: ReportPeriod, range: ReportRange, now: Date): ReportRange {
  const months = { thisMonth: 1, lastMonth: 1, last3Months: 3, thisYear: 12 }[period as string];
  const { start, end } = range;
  const earlier = (d: Date) =>
    months === undefined
      ? new Date(d.getFullYear(), d.getMonth(), d.getDate() - daysBetween(start, end))
      : new Date(d.getFullYear(), d.getMonth() - months, d.getDate());
  const from = earlier(start);
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  if (tomorrow >= end || tomorrow <= start) return { start: from, end: start };
  const until = new Date(from.getFullYear(), from.getMonth(), from.getDate() + daysBetween(start, tomorrow));
  return { start: from, end: until < start ? until : start };
}

/** Total expenses in a range. */
export function spentIn(rows: SpendRow[], range: ReportRange): number {
  return rows.reduce((s, r) => (r.type === 'expense' && contains(range, r.date) ? s + r.paise : s), 0);
}

export function contains(range: ReportRange, d: Date): boolean {
  return d >= range.start && d < range.end;
}

export interface MonthBucket {
  month: Date;
  incomePaise: number;
  expensePaise: number;
}

/** Money in and out for each of the last `count` months, this month last. Months with nothing count as zero. */
export function monthTrend(rows: SpendRow[], now: Date, count = 6): MonthBucket[] {
  return Array.from({ length: count }, (_, i) => {
    const month = new Date(now.getFullYear(), now.getMonth() - (count - 1 - i), 1);
    const range = { start: month, end: new Date(month.getFullYear(), month.getMonth() + 1, 1) };
    const total = (type: SpendRow['type']) => rows.reduce((s, r) => (r.type === type && contains(range, r.date) ? s + r.paise : s), 0);
    return { month, incomePaise: total('income'), expensePaise: total('expense') };
  });
}

export interface Report {
  range: ReportRange;
  incomePaise: number;
  expensePaise: number;
  netPaise: number;
  savingsRate: number | null;
  transactionCount: number;
  months: MonthBucket[];
  categories: SpendLine[];
  merchants: SpendLine[];
  rows: SpendRow[];
}

/** Puts the parts of a split back together, so one payment counts as one visit. */
function wholePayments(rows: SpendRow[]): SpendRow[] {
  const whole = new Map<string, SpendRow>();
  for (const r of rows) {
    const before = whole.get(r.transactionId);
    whole.set(r.transactionId, before ? { ...before, paise: before.paise + r.paise } : r);
  }
  return [...whole.values()];
}

/** Report for a range. Rows must already have splits applied. Transfers are excluded. */
export function buildReport(rows: SpendRow[], range: ReportRange, topMerchants = 10): Report {
  const inRange = rows
    .filter((r) => contains(range, r.date) && (r.type === 'expense' || r.type === 'income'))
    .sort((a, b) => a.date.getTime() - b.date.getTime());

  let income = 0;
  let expense = 0;
  const perMonth = new Map<string, { month: Date; inc: number; exp: number }>();
  for (const r of inRange) {
    const month = new Date(r.date.getFullYear(), r.date.getMonth(), 1);
    const key = month.getTime().toString();
    const bucket = perMonth.get(key) ?? { month, inc: 0, exp: 0 };
    if (r.type === 'income') {
      income += r.paise;
      bucket.inc += r.paise;
    } else {
      expense += r.paise;
      bucket.exp += r.paise;
    }
    perMonth.set(key, bucket);
  }

  // One bar per month in the range, even when empty.
  const months: MonthBucket[] = [];
  let m = new Date(range.start.getFullYear(), range.start.getMonth(), 1);
  while (m < range.end) {
    const b = perMonth.get(m.getTime().toString());
    months.push({ month: m, incomePaise: b?.inc ?? 0, expensePaise: b?.exp ?? 0 });
    m = new Date(m.getFullYear(), m.getMonth() + 1, 1);
  }

  const expenses = inRange.filter((r) => r.type === 'expense');
  const categories = spendBy(expenses, (r) => r.categoryName, (r) => r.paise, 'Uncategorised');
  const merchants = spendBy(wholePayments(expenses), (r) => r.payee, (r) => r.paise, 'No payee').slice(0, topMerchants);

  const net = income - expense;
  return {
    range,
    incomePaise: income,
    expensePaise: expense,
    netPaise: net,
    savingsRate: income <= 0 ? null : (net * 100) / income,
    transactionCount: new Set(inRange.map((r) => r.transactionId)).size,
    months,
    categories,
    merchants,
    rows: inRange,
  };
}

/**
 * A payee is text from a bank message. One that starts like a formula would be
 * run by a spreadsheet, so it is marked as text with a leading apostrophe.
 */
function plainText(v: string): string {
  return /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
}

/** CSV of rows: Date, Type, Category, Payee, Amount (₹). Dates are ISO. */
export function reportCsv(rows: SpendRow[]): string {
  const lines = ['Date,Type,Category,Payee,Amount'];
  for (const r of rows) {
    const d = r.date;
    const date = `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
    const type = r.type === 'income' ? 'Income' : 'Expense';
    lines.push([date, type, plainText(r.categoryName), plainText(r.payee), (r.paise / 100).toFixed(2)].map(csvField).join(','));
  }
  return lines.join('\n') + '\n';
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function csvField(v: string): string {
  if (/[,"\n\r]/.test(v)) return `"${v.replace(/"/g, '""')}"`;
  return v;
}

/** Turns the ledger's spending (see spendTxns) into report rows. */
export function txnsToSpendRows(txns: readonly Txn[]): SpendRow[] {
  return txns.map((t) => ({
    transactionId: t.id,
    type: t.type,
    date: t.occurredOn,
    categoryId: t.category,
    categoryName: t.category,
    paise: t.amountPaise,
    payee: t.payee,
    tag: t.tagId ?? null,
  }));
}
