/** "Your Top 3 Moves": the most useful things to do next, from the user's own figures. */
import { budgetAlert, budgetDetail, type BudgetAlert, type BudgetDetail } from './budgetDetail';
import type { Budget } from './budgets';
import type { Txn } from './activity';
import type { FinScoreCategory, FinScoreComponent } from './finscore';

export interface BudgetWarning extends BudgetAlert {
  detail: BudgetDetail;
}

/** The month's budgets that are over their limit or heading there. Over comes first, then the largest overspend. */
export function budgetWarnings(
  budgets: readonly Budget[],
  spend: readonly Txn[],
  month: Date,
  now: Date,
  money: (paise: number) => string,
): BudgetWarning[] {
  const past = (d: BudgetDetail) => Math.max(d.spentPaise, d.projectedPaise ?? 0) - d.budget.limitPaise;
  return budgets
    .filter((b) => b.year === month.getFullYear() && b.month === month.getMonth() + 1)
    .flatMap((b) => {
      const detail = budgetDetail(b, spend, now);
      const alert = budgetAlert(detail, money);
      return alert ? [{ ...alert, detail }] : [];
    })
    .sort((a, b) => Number(b.detail.status === 'over') - Number(a.detail.status === 'over') || past(b.detail) - past(a.detail));
}

export interface Move {
  key: string;
  title: string;
  body: string;
  /** Where the move is done: a budget's alert, or the part of the score it would raise. */
  target: { budgetId: string } | { score: FinScoreCategory };
}

/** Budgets in trouble first, then the parts of the score with the most points left to win. */
export function topMoves(warnings: readonly BudgetWarning[], components: readonly FinScoreComponent[], count = 3): Move[] {
  const fromBudgets = warnings.map((w): Move => ({
    key: w.detail.budget.id,
    title: w.title,
    body: w.recommendation,
    target: { budgetId: w.detail.budget.id },
  }));
  const left = (c: FinScoreComponent) => c.maxPerformance - c.earnedPerformance;
  const fromScore = components
    // There are no lessons in the app, so that part cannot be a move. A budget warning already covers budgets.
    .filter((c) => c.applicable && left(c) >= 1 && c.category !== 'financialLearning' && !(c.category === 'budgetDiscipline' && warnings.length > 0))
    .sort((a, b) => left(b) - left(a))
    .map((c): Move => ({ key: c.category, title: c.title, body: c.recommendation, target: { score: c.category } }));
  return [...fromBudgets, ...fromScore].slice(0, count);
}
