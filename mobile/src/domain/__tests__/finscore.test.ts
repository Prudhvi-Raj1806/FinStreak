import { computeFinScore, finScoreLabel, CATEGORY_ORDER, CATEGORY_INFO, type FinScoreInput } from '@/domain/finscore';
import { EMPTY_STREAK } from '@/domain/streak';
import type { Txn } from '@/domain/activity';

const NOW = new Date(2026, 11, 15, 12, 0, 0);

function empty(overrides: Partial<FinScoreInput> = {}): FinScoreInput {
  return {
    now: NOW,
    txns: [],
    accounts: [],
    budgets: [],
    goals: [],
    contributions: [],
    loans: [],
    streak: EMPTY_STREAK,
    learning: [],
    ...overrides,
  };
}

/** One transaction in the middle of each of the last six months. */
function monthly(type: 'income' | 'expense', amountPaise: number, category = 'Salary'): Txn[] {
  const out: Txn[] = [];
  for (let i = 0; i < 6; i++) {
    out.push({
      id: `${type}-${i}`,
      type,
      amountPaise,
      category,
      payee: category,
      accountId: null,
      occurredOn: new Date(NOW.getFullYear(), NOW.getMonth() - i, 15),
    });
  }
  return out;
}

function part(result: ReturnType<typeof computeFinScore>, name: string) {
  const found = result.components.find((c) => c.category === name);
  if (!found) throw new Error(`missing ${name}`);
  return found;
}

describe('FinScore', () => {
  it('has the ten categories with the Flutter weights', () => {
    expect(CATEGORY_ORDER).toHaveLength(10);
    const foundation = CATEGORY_ORDER.reduce((s, c) => s + CATEGORY_INFO[c].foundation, 0);
    const performance = CATEGORY_ORDER.reduce((s, c) => s + CATEGORY_INFO[c].performance, 0);
    expect(foundation).toBe(40);
    expect(performance).toBe(70);
  });

  it('scores the foundation alone when there is no data', () => {
    const result = computeFinScore(empty());
    expect(result.score).toBe(40);
    expect(result.label).toBe('Fair');
    expect(result.topPercent).toBe(60);
    expect(result.components.every((c) => c.earnedPerformance === 0)).toBe(true);
  });

  it('marks parts with no data as not applicable', () => {
    const result = computeFinScore(empty());
    expect(part(result, 'incomeStability').applicable).toBe(true);
    expect(part(result, 'savingsDiscipline').applicable).toBe(false);
    expect(part(result, 'budgetDiscipline').applicable).toBe(false);
    expect(part(result, 'emergencyFund').applicable).toBe(false);
  });

  it('gives full savings credit for a 50% savings rate in every month', () => {
    const txns = [...monthly('income', 100_000), ...monthly('expense', 50_000, 'Food')];
    const savings = part(computeFinScore(empty({ txns })), 'savingsDiscipline');
    expect(savings.applicable).toBe(true);
    expect(savings.earnedPerformance).toBeCloseTo(9, 6);
  });

  it('scores steady income from one source', () => {
    const txns = monthly('income', 100_000);
    const income = part(computeFinScore(empty({ txns })), 'incomeStability');
    // Steady (consistency 1), every month (1), one source of three (1/3): 6 * (0.65 + 0.2 + 0.05).
    expect(income.earnedPerformance).toBeCloseTo(5.4, 6);
  });

  it('never goes above 100 or below 0', () => {
    const txns = [...monthly('income', 1_000_000), ...monthly('expense', 1)];
    const streak = { ...EMPTY_STREAK, totalDays: 400, currentStreak: 60, history: [] };
    const result = computeFinScore(empty({ txns, streak }));
    expect(result.score).toBeGreaterThanOrEqual(0);
    expect(result.score).toBeLessThanOrEqual(100);
  });

  it('maps scores to labels', () => {
    expect(finScoreLabel(85)).toBe('Excellent');
    expect(finScoreLabel(60)).toBe('Good');
    expect(finScoreLabel(40)).toBe('Fair');
    expect(finScoreLabel(39)).toBe('Needs work');
  });
});
