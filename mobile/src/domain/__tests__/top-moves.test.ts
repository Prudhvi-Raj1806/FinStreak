import type { Txn } from '../activity';
import type { FinScoreCategory, FinScoreComponent } from '../finscore';
import { budgetWarnings, topMoves } from '../topMoves';

const NOW = new Date(2026, 11, 20);
const money = (p: number) => `₹${p / 100}`;
const spent = (id: string, category: string, amountPaise: number): Txn => ({
  id, type: 'expense', amountPaise, category, payee: 'x', accountId: null, occurredOn: new Date(2026, 11, 3),
});
const budget = (id: string, categoryName: string, month = 12) => ({ id, categoryName, limitPaise: 1000, year: 2026, month });
const part = (category: FinScoreCategory, earned: number, applicable = true): FinScoreComponent => ({
  category, title: category, foundation: 1, maxPerformance: 9, earnedPerformance: earned, applicable, summary: '', recommendation: `do ${category}`,
});

const warnings = budgetWarnings(
  [budget('a', 'Food & Drink'), budget('b', 'Shopping'), budget('c', 'Travel'), budget('old', 'Shopping', 11)],
  [spent('1', 'Food & Drink', 1100), spent('2', 'Shopping', 1500), spent('3', 'Travel', 100)],
  new Date(2026, 11, 1),
  NOW,
  money,
);

it('lists only the budgets of the month in trouble, worst first', () => {
  expect(warnings.map((w) => w.title)).toEqual(['Shopping is over budget', 'Food & Drink is over budget']);
});

it('puts budgets first, then the score part with the most to gain', () => {
  const parts = [part('savingsDiscipline', 8), part('debtManagement', 2), part('budgetDiscipline', 0), part('financialLearning', 0), part('investmentHabit', 0, false)];
  expect(topMoves(warnings, parts).map((m) => m.key)).toEqual(['b', 'a', 'debtManagement']);
  expect(topMoves([], parts).map((m) => m.key)).toEqual(['budgetDiscipline', 'debtManagement', 'savingsDiscipline']);
});

it('has nothing to say when every part is full', () => {
  expect(topMoves([], [part('savingsDiscipline', 9)])).toEqual([]);
});
