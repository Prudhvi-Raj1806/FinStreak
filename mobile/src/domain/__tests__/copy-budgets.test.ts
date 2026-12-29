import { copyBudgetDrafts, type Budget } from '../budgets';

const b = (id: string, categoryName: string, limitPaise: number, year: number, month: number): Budget => ({
  id, categoryName, limitPaise, year, month,
});

describe('copyBudgetDrafts', () => {
  const budgets = [
    b('1', 'Food', 500_000, 2027, 1),
    b('2', 'Travel', 200_000, 2027, 1),
    b('3', 'Food', 450_000, 2027, 2),
  ];

  it('copies last month\'s budgets into the target month', () => {
    expect(copyBudgetDrafts(budgets, { year: 2027, month: 1 }, { year: 2027, month: 2 })).toEqual([
      { categoryName: 'Travel', limitPaise: 200_000, year: 2027, month: 2 },
    ]);
  });

  it('never overwrites a budget that already exists in the target month', () => {
    const drafts = copyBudgetDrafts(budgets, { year: 2027, month: 1 }, { year: 2027, month: 2 });
    expect(drafts.map((d) => d.categoryName)).not.toContain('Food');
  });

  it('matches categories regardless of case and spaces', () => {
    const odd = [b('1', ' food ', 500_000, 2027, 1), b('2', 'FOOD', 300_000, 2027, 2)];
    expect(copyBudgetDrafts(odd, { year: 2027, month: 1 }, { year: 2027, month: 2 })).toEqual([]);
  });

  it('returns nothing when the previous month has no budgets', () => {
    expect(copyBudgetDrafts(budgets, { year: 2026, month: 12 }, { year: 2027, month: 1 })).toEqual([]);
  });

  it('copies each category only once', () => {
    const dup = [b('1', 'Food', 500_000, 2027, 1), b('2', 'Food', 400_000, 2027, 1)];
    expect(copyBudgetDrafts(dup, { year: 2027, month: 1 }, { year: 2027, month: 2 })).toHaveLength(1);
  });
});
