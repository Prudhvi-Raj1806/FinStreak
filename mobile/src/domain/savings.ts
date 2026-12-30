import { addDays, startOfDay } from './dates';

export type SavingsRuleType = 'round_up' | 'pay_day' | 'weekly' | 'salary_percent';

export interface SavingsRule {
  id: string;
  type: SavingsRuleType;
  amountPaise: number;
  dayOfMonth?: number;
  /** For the salary kind: the share of each income entry to save, from 1 to 100. */
  percent?: number;
  goalId?: string | null;
  active: boolean;
  createdAt: Date;
}

export interface CashEntry {
  id: string;
  date: Date;
  amountPaise: number;
  isExpense: boolean;
  isIncome: boolean;
}

export interface PendingSweep {
  key: string;
  ruleId: string;
  amountPaise: number;
  goalId: string | null;
  date: Date;
}

/** Amount that brings `amountPaise` up to the next multiple of `stepPaise`. */
export function roundUpAmount(amountPaise: number, stepPaise: number): number {
  if (stepPaise <= 0 || amountPaise <= 0) return 0;
  const rem = amountPaise % stepPaise;
  return rem === 0 ? 0 : stepPaise - rem;
}

/**
 * Savings the active rules have earned and not yet recorded. Keys in
 * `appliedKeys` are skipped, which makes repeated runs safe.
 */
export function pendingSweeps(
  rules: SavingsRule[],
  entries: CashEntry[],
  appliedKeys: Set<string>,
  now: Date,
): PendingSweep[] {
  const out: PendingSweep[] = [];
  const today = startOfDay(now);

  for (const rule of rules) {
    if (!rule.active) continue;
    const start = startOfDay(rule.createdAt);

    if (rule.type === 'round_up') {
      for (const e of entries) {
        if (!e.isExpense) continue;
        const day = startOfDay(e.date);
        if (day < start || day > today) continue;
        const key = `ru_${rule.id}_${e.id}`;
        if (appliedKeys.has(key)) continue;
        const amount = roundUpAmount(e.amountPaise, rule.amountPaise);
        if (amount === 0) continue;
        out.push({ key, ruleId: rule.id, amountPaise: amount, goalId: rule.goalId ?? null, date: e.date });
      }
    } else if (rule.type === 'salary_percent') {
      const share = rule.percent ?? 0;
      if (share <= 0) continue;
      for (const e of entries) {
        if (!e.isIncome) continue;
        const day = startOfDay(e.date);
        if (day < start || day > today) continue;
        const key = `sp_${rule.id}_${e.id}`;
        if (appliedKeys.has(key)) continue;
        const amount = Math.round((e.amountPaise * share) / 100);
        if (amount <= 0) continue;
        out.push({ key, ruleId: rule.id, amountPaise: amount, goalId: rule.goalId ?? null, date: e.date });
      }
    } else if (rule.type === 'weekly') {
      if (rule.amountPaise <= 0) continue;
      for (let week = start; week <= today; week = addDays(week, 7)) {
        const key = `wk_${rule.id}_${week.getFullYear()}-${week.getMonth() + 1}-${week.getDate()}`;
        if (appliedKeys.has(key)) continue;
        out.push({ key, ruleId: rule.id, amountPaise: rule.amountPaise, goalId: rule.goalId ?? null, date: week });
      }
    } else {
      const day = rule.dayOfMonth ?? 1;
      let year = start.getFullYear();
      let month = start.getMonth();
      const lastMonth = new Date(today.getFullYear(), today.getMonth(), 1);
      while (new Date(year, month, 1) <= lastMonth) {
        const lastDay = new Date(year, month + 1, 0).getDate();
        const payDate = new Date(year, month, Math.min(day, lastDay));
        const key = `pd_${rule.id}_${year}-${String(month + 1).padStart(2, '0')}`;
        if (payDate >= start && payDate <= today && !appliedKeys.has(key) && rule.amountPaise > 0) {
          out.push({ key, ruleId: rule.id, amountPaise: rule.amountPaise, goalId: rule.goalId ?? null, date: payDate });
        }
        month++;
        if (month > 11) {
          month = 0;
          year++;
        }
      }
    }
  }
  return out.sort((a, b) => a.date.getTime() - b.date.getTime());
}

export interface MonthSummary {
  incomePaise: number;
  expensePaise: number;
  netPaise: number;
  savingsRate: number | null;
}

export function monthSummary(entries: CashEntry[], now: Date): MonthSummary {
  let income = 0;
  let expense = 0;
  for (const e of entries) {
    if (e.date.getFullYear() !== now.getFullYear() || e.date.getMonth() !== now.getMonth()) continue;
    if (e.isIncome) income += e.amountPaise;
    if (e.isExpense) expense += e.amountPaise;
  }
  const net = income - expense;
  return {
    incomePaise: income,
    expensePaise: expense,
    netPaise: net,
    savingsRate: income <= 0 ? null : (net * 100) / income,
  };
}

export interface NoSpendStats {
  daysSoFar: number;
  noSpendDays: number;
  currentStreak: number;
}

export function noSpendStats(entries: CashEntry[], now: Date): NoSpendStats {
  const spendDays = new Set<number>();
  for (const e of entries) if (e.isExpense) spendDays.add(startOfDay(e.date).getTime());
  const key = (d: Date) => startOfDay(d).getTime();

  let noSpend = 0;
  for (let d = 1; d <= now.getDate(); d++) {
    if (!spendDays.has(new Date(now.getFullYear(), now.getMonth(), d).getTime())) noSpend++;
  }

  let streak = 0;
  let day = startOfDay(now);
  while (!spendDays.has(key(day)) && streak < 3650) {
    streak++;
    day = new Date(day.getFullYear(), day.getMonth(), day.getDate() - 1);
  }
  return { daysSoFar: now.getDate(), noSpendDays: noSpend, currentStreak: streak };
}

/** A savings rule as the app stores it, with the name the user gave it. */
export interface StoredSavingsRule extends SavingsRule {
  name: string;
}

/** A sweep the app has already recorded. Its key stops it being recorded twice. */
export interface SweepRecord {
  key: string;
  ruleId: string;
  amountPaise: number;
  goalId: string | null;
  date: Date;
}

/** Cash entries for the savings maths, from the ledger's transactions. */
export function cashEntriesFrom(txns: readonly { id: string; type: string; amountPaise: number; occurredOn: Date }[]): CashEntry[] {
  return txns.map((t) => ({
    id: t.id,
    date: t.occurredOn,
    amountPaise: t.amountPaise,
    isExpense: t.type === 'expense',
    isIncome: t.type === 'income',
  }));
}
