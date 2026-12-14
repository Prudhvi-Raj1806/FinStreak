/**
 * Monthly category budgets. Ported from budgets_view_model.dart.
 * Spend counts expenses in the month. Income and transfers are ignored.
 */
import type { Txn } from './activity';

export interface Budget {
  id: string;
  categoryName: string;
  /** Integer paise. */
  limitPaise: number;
  year: number;
  month: number; // 1-12
}

export interface BudgetSummary {
  budget: Budget;
  spentPaise: number;
  remainingPaise: number;
  /** 0 to 1, for a progress bar. */
  progress: number;
  isOver: boolean;
}

export interface BudgetsState {
  budgets: BudgetSummary[];
  totalLimitPaise: number;
  totalSpentPaise: number;
}

export function budgetsForMonth(budgets: readonly Budget[], txns: readonly Txn[], year: number, month: number): BudgetsState {
  const spent = new Map<string, number>();
  for (const t of txns) {
    if (t.type !== 'expense') continue;
    const d = t.occurredOn;
    if (d.getFullYear() !== year || d.getMonth() + 1 !== month) continue;
    spent.set(t.category, (spent.get(t.category) ?? 0) + t.amountPaise);
  }

  let totalLimitPaise = 0;
  let totalSpentPaise = 0;
  const summaries = budgets
    .filter((b) => b.year === year && b.month === month)
    .map((b) => {
      const spentPaise = spent.get(b.categoryName) ?? 0;
      totalLimitPaise += b.limitPaise;
      totalSpentPaise += spentPaise;
      return {
        budget: b,
        spentPaise,
        remainingPaise: b.limitPaise - spentPaise,
        progress: b.limitPaise > 0 ? Math.min(spentPaise / b.limitPaise, 1) : 0,
        isOver: spentPaise > b.limitPaise,
      };
    });

  return { budgets: summaries, totalLimitPaise, totalSpentPaise };
}

/**
 * Saves a budget for a category and month. If one already exists for that
 * category and month, its limit is replaced rather than duplicated.
 */
export function upsertBudget(budgets: readonly Budget[], draft: Omit<Budget, 'id'>, newId: string): Budget[] {
  const key = draft.categoryName.trim().toLowerCase();
  const exists = budgets.some(
    (b) => b.categoryName.trim().toLowerCase() === key && b.year === draft.year && b.month === draft.month,
  );
  if (!exists) return [...budgets, { ...draft, id: newId }];
  return budgets.map((b) =>
    b.categoryName.trim().toLowerCase() === key && b.year === draft.year && b.month === draft.month
      ? { ...b, limitPaise: draft.limitPaise }
      : b,
  );
}

/** Moves a year and month by `delta` months. */
export function shiftMonth(year: number, month: number, delta: number): { year: number; month: number } {
  const index = year * 12 + (month - 1) + delta;
  return { year: Math.floor(index / 12), month: (index % 12) + 1 };
}
