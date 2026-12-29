/**
 * Pure logic behind the Insights screen and FIN AI's context: month totals,
 * category breakdowns, a month-end spending forecast, and plain-language
 * patterns. Everything runs on the device from the user's own transactions;
 * nothing here calls a model.
 */
import { spendBy, type SpendLine } from './spend';
import type { Txn, TxnType } from './activity';

export interface MonthWindow {
  start: Date;
  end: Date;
  /** Days in the month. */
  days: number;
}

export function monthWindow(month: Date): MonthWindow {
  const start = new Date(month.getFullYear(), month.getMonth(), 1);
  const end = new Date(month.getFullYear(), month.getMonth() + 1, 1);
  const days = Math.round((end.getTime() - start.getTime()) / 86_400_000);
  return { start, end, days };
}

/** The month `n` months away from `month`, normalised to its first day. */
export function shiftMonth(month: Date, n: number): Date {
  return new Date(month.getFullYear(), month.getMonth() + n, 1);
}

export function txnsInMonth(txns: readonly Txn[], month: Date): Txn[] {
  const { start, end } = monthWindow(month);
  return txns.filter((t) => t.occurredOn >= start && t.occurredOn < end);
}

export interface MonthTotal {
  expensePaise: number;
  incomePaise: number;
  /** Income minus expense, may be negative. */
  netPaise: number;
  /** Share of income kept, 0..1. Null when there was no income. */
  savingsRate: number | null;
}

/** Income and expenses for the month. Transfers between the user's own accounts count as neither. */
export function monthTotal(txns: readonly Txn[], month: Date): MonthTotal {
  let expensePaise = 0;
  let incomePaise = 0;
  for (const t of txnsInMonth(txns, month)) {
    if (t.type === 'expense') expensePaise += t.amountPaise;
    else if (t.type === 'income') incomePaise += t.amountPaise;
  }
  return {
    expensePaise,
    incomePaise,
    netPaise: incomePaise - expensePaise,
    savingsRate: incomePaise > 0 ? (incomePaise - expensePaise) / incomePaise : null,
  };
}

export interface CategoryShare extends SpendLine {
  /** Share of the type's total for the month, 0..1. */
  share: number;
}

export function categoryBreakdown(txns: readonly Txn[], month: Date, type: TxnType): CategoryShare[] {
  const picked = txnsInMonth(txns, month).filter((t) => t.type === type);
  const lines = spendBy(picked, (t) => t.category, (t) => t.amountPaise, 'Other');
  const total = lines.reduce((s, l) => s + l.paise, 0);
  return lines.map((l) => ({ ...l, share: total > 0 ? l.paise / total : 0 }));
}

export interface Forecast {
  spentSoFarPaise: number;
  dailyAveragePaise: number;
  projectedPaise: number;
  daysElapsed: number;
  daysInMonth: number;
}

/**
 * Projects this month's expenses to month end at the average daily rate so far.
 * `now` decides the month: for a past month the whole month counts as elapsed.
 */
export function forecastMonth(txns: readonly Txn[], now: Date): Forecast {
  const { days } = monthWindow(now);
  const spentSoFarPaise = monthTotal(txns, now).expensePaise;
  const daysElapsed = Math.min(days, now.getDate());
  const dailyAveragePaise = daysElapsed > 0 ? Math.round(spentSoFarPaise / daysElapsed) : 0;
  return {
    spentSoFarPaise,
    dailyAveragePaise,
    projectedPaise: dailyAveragePaise * days,
    daysElapsed,
    daysInMonth: days,
  };
}

export type InsightTone = 'good' | 'warn' | 'info';

export interface InsightCard {
  title: string;
  body: string;
  tone: InsightTone;
}

/** Percent change from `before` to `after`, or null when `before` is zero. */
export function percentChange(before: number, after: number): number | null {
  if (before === 0) return null;
  return Math.round(((after - before) / before) * 100);
}

/**
 * Plain-language patterns for the month: where money went, how this month
 * compares with last, the biggest single expense, and payees that recur.
 * `formatMoney` turns paise into text (for example "₹1,200"). `whole` is the same
 * list without splits applied, so the biggest expense is a whole payment.
 */
export function monthPatterns(
  txns: readonly Txn[],
  month: Date,
  formatMoney: (paise: number) => string,
  whole: readonly Txn[] = txns,
): InsightCard[] {
  const cards: InsightCard[] = [];
  const now = monthTotal(txns, month);
  const prev = monthTotal(txns, shiftMonth(month, -1));
  const expenses = categoryBreakdown(txns, month, 'expense');

  if (expenses.length > 0) {
    const top = expenses[0];
    cards.push({
      title: `Most spent on ${top.label}`,
      body: `${formatMoney(top.paise)} this month, ${Math.round(top.share * 100)}% of your expenses.`,
      tone: 'info',
    });
  }

  const change = percentChange(prev.expensePaise, now.expensePaise);
  if (change !== null && now.expensePaise > 0) {
    cards.push(
      change > 0
        ? {
            title: 'Spending is up',
            body: `Expenses are ${change}% higher than last month.`,
            tone: 'warn',
          }
        : {
            title: 'Spending is down',
            body: `Expenses are ${Math.abs(change)}% lower than last month.`,
            tone: 'good',
          },
    );
  }

  if (now.savingsRate !== null) {
    const pct = Math.round(now.savingsRate * 100);
    cards.push(
      pct >= 20
        ? { title: 'Good savings rate', body: `You kept ${pct}% of your income this month.`, tone: 'good' }
        : pct >= 0
          ? { title: 'Savings are thin', body: `You kept ${pct}% of your income. Aim for 20% or more.`, tone: 'warn' }
          : { title: 'Spending more than you earn', body: `Expenses are ${-pct}% above income this month.`, tone: 'warn' },
    );
  }

  const monthExpenses = txnsInMonth(whole, month).filter((t) => t.type === 'expense');
  if (monthExpenses.length > 0) {
    const biggest = monthExpenses.reduce((a, b) => (b.amountPaise > a.amountPaise ? b : a));
    cards.push({
      title: 'Biggest single expense',
      body: `${formatMoney(biggest.amountPaise)} at ${biggest.payee || biggest.category}.`,
      tone: 'info',
    });
  }

  const recurring = recurringPayees(txns, month, 3);
  if (recurring.length > 0) {
    cards.push({
      title: 'Recurring payments',
      body: `${recurring.slice(0, 3).join(', ')} show up in at least 3 of the last 6 months.`,
      tone: 'info',
    });
  }

  return cards;
}

/** Payees seen in at least `minMonths` of the six months up to and including `month`. */
export function recurringPayees(txns: readonly Txn[], month: Date, minMonths: number): string[] {
  const monthsByPayee = new Map<string, Set<number>>();
  for (let i = 0; i < 6; i++) {
    const m = shiftMonth(month, -i);
    const { start, end } = monthWindow(m);
    for (const t of txns) {
      if (t.type !== 'expense' || !t.payee.trim()) continue;
      if (t.occurredOn < start || t.occurredOn >= end) continue;
      const key = t.payee.trim();
      const set = monthsByPayee.get(key) ?? new Set<number>();
      set.add(i);
      monthsByPayee.set(key, set);
    }
  }
  return [...monthsByPayee.entries()]
    .filter(([, set]) => set.size >= minMonths)
    .map(([payee]) => payee)
    .sort();
}

/** A short text summary for FIN AI: this month's totals and top categories. */
export function monthSummaryText(
  txns: readonly Txn[],
  month: Date,
  formatMoney: (paise: number) => string,
): string {
  const total = monthTotal(txns, month);
  const top = categoryBreakdown(txns, month, 'expense').slice(0, 5);
  const label = month.toLocaleString('en-IN', { month: 'long', year: 'numeric' });
  const lines = [
    `Month: ${label}`,
    `Income: ${formatMoney(total.incomePaise)}`,
    `Expenses: ${formatMoney(total.expensePaise)}`,
    `Net: ${formatMoney(total.netPaise)}`,
  ];
  if (top.length > 0) {
    lines.push('Top expense categories:');
    for (const c of top) lines.push(`- ${c.label}: ${formatMoney(c.paise)} (${c.count} transactions)`);
  }
  return lines.join('\n');
}
