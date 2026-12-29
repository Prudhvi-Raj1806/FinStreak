import type { Txn } from './activity';
import type { Budget } from './budgets';

/** Fewer days or payments than this say too little about where the month is heading. */
const MIN_PACE_DAYS = 5;
const MIN_PACE_PAYMENTS = 3;
const AVERAGE_MONTHS = 3;

export interface BudgetDetail {
  budget: Budget;
  /** The month's payments in this category, newest first. A split payment shows only its part. */
  txns: Txn[];
  spentPaise: number;
  /** Negative when over the limit. */
  leftPaise: number;
  usedPercent: number;
  /** Where the budget's month is, compared with today. */
  when: 'past' | 'current' | 'future';
  /** Days left in the month, counting today. Zero for a past month. */
  daysLeft: number;
  /** What can be spent each remaining day, or null when nothing is left or the month is not running. */
  perDayPaise: number | null;
  /** Month-end total at the pace so far, or null when there is too little to judge by. */
  projectedPaise: number | null;
  /** Average monthly spend in this category over the earlier months with records. */
  average: { paise: number; months: number } | null;
  status: 'over' | 'heading-over' | 'on-track';
}

const sum = (txns: readonly Txn[]) => txns.reduce((s, t) => s + t.amountPaise, 0);

/** Everything the budget pages show. `spend` must have splits applied (see spendTxns). */
export function budgetDetail(budget: Budget, spend: readonly Txn[], now: Date): BudgetDetail {
  const inMonth = (t: Txn, year: number, month: number) =>
    t.type === 'expense' && t.occurredOn.getFullYear() === year && t.occurredOn.getMonth() === month;

  const monthIndex = budget.month - 1;
  const txns = spend
    .filter((t) => t.category === budget.categoryName && inMonth(t, budget.year, monthIndex))
    .sort((a, b) => b.occurredOn.getTime() - a.occurredOn.getTime());
  const spentPaise = sum(txns);
  const leftPaise = budget.limitPaise - spentPaise;

  const offset = (budget.year - now.getFullYear()) * 12 + (monthIndex - now.getMonth());
  const when = offset < 0 ? 'past' : offset > 0 ? 'future' : 'current';
  const days = new Date(budget.year, budget.month, 0).getDate();
  const daysLeft = when === 'past' ? 0 : when === 'future' ? days : days - now.getDate() + 1;

  const enoughToJudge = when === 'current' && now.getDate() >= MIN_PACE_DAYS && txns.length >= MIN_PACE_PAYMENTS;
  const projectedPaise = enoughToJudge ? Math.round((spentPaise / now.getDate()) * days) : null;

  let months = 0;
  let earlier = 0;
  for (let i = 1; i <= AVERAGE_MONTHS; i++) {
    const m = new Date(budget.year, monthIndex - i, 1);
    const all = spend.filter((t) => inMonth(t, m.getFullYear(), m.getMonth()));
    if (all.length === 0) continue; // The user was not recording that month.
    months += 1;
    earlier += sum(all.filter((t) => t.category === budget.categoryName));
  }

  return {
    budget,
    txns,
    spentPaise,
    leftPaise,
    usedPercent: budget.limitPaise > 0 ? Math.round((spentPaise / budget.limitPaise) * 100) : 0,
    when,
    daysLeft,
    perDayPaise: when === 'current' && leftPaise > 0 ? Math.floor(leftPaise / daysLeft) : null,
    projectedPaise,
    average: months > 0 ? { paise: Math.round(earlier / months), months } : null,
    status: leftPaise < 0 ? 'over' : projectedPaise !== null && projectedPaise > budget.limitPaise ? 'heading-over' : 'on-track',
  };
}

export interface BudgetAlert {
  title: string;
  evidence: string;
  impact: string;
  recommendation: string;
  /** What "Ask Fin for a plan" asks. */
  question: string;
}

/** The alert for a budget that is over its limit or heading there, or null when it is on track. */
export function budgetAlert(d: BudgetDetail, money: (paise: number) => string): BudgetAlert | null {
  if (d.status === 'on-track') return null;
  const name = d.budget.categoryName;
  const usual = d.average
    ? d.average.months === 1
      ? ` In the one earlier month on record you spent ${money(d.average.paise)}.`
      : ` Your ${d.average.months}-month average is ${money(d.average.paise)}.`
    : '';
  const evidence = `You spent ${money(d.spentPaise)} of your ${money(d.budget.limitPaise)} budget, across ${d.txns.length} ${d.txns.length === 1 ? 'payment' : 'payments'}.${usual}`;

  if (d.status === 'over') {
    const over = money(-d.leftPaise);
    return {
      title: `${name} is over budget`,
      evidence,
      impact:
        d.when === 'current' && d.projectedPaise !== null
          ? `You are ${over} over your plan. If this pace continues, the month ends at about ${money(d.projectedPaise)}.`
          : `You are ${over} over your plan.`,
      recommendation:
        d.when === 'current'
          ? `Pause ${name} spending for the rest of the month to limit the overage.`
          : `Plan for this in your next ${name} budget, or raise its limit.`,
      question: `My ${name} budget is ${over} over its ${money(d.budget.limitPaise)} limit. How do I bring this back on track?`,
    };
  }
  const projected = d.projectedPaise ?? 0;
  return {
    title: `${name} is heading over budget`,
    evidence,
    impact: `If this pace continues, the month ends at about ${money(projected)}, which is ${money(projected - d.budget.limitPaise)} over your plan.`,
    recommendation: `Keep ${name} spending under ${money(d.perDayPaise ?? 0)}/day for the remaining ${d.daysLeft} ${d.daysLeft === 1 ? 'day' : 'days'} to stay on plan.`,
    question: `I have ${money(d.leftPaise)} left in my ${name} budget for ${d.daysLeft} ${d.daysLeft === 1 ? 'day' : 'days'}. How do I stay on plan?`,
  };
}
