import {
  EMPTY_STREAK,
  dayGap,
  effectiveStreak,
  isStreakBroken,
  monthConsistency,
  nextStreakAfterReconcile,
  reconcile,
  reconcileSummary,
  type StreakState,
} from '@/domain/streak';
import type { Txn } from '@/domain/activity';

const NOON = (y: number, m: number, d: number) => new Date(y, m - 1, d, 12, 0, 0);

function txn(overrides: Partial<Txn> & { occurredOn: Date }): Txn {
  return { id: 't', type: 'expense', amountPaise: 1000, category: 'Food', payee: 'x', accountId: null, ...overrides };
}

describe('nextStreakAfterReconcile', () => {
  it('starts at 1 with no earlier reconcile', () => {
    expect(nextStreakAfterReconcile(0, null)).toBe(1);
  });

  it('adds one for a reconcile on the next day', () => {
    expect(nextStreakAfterReconcile(4, 1)).toBe(5);
  });

  it('cuts the streak by 20% after a missed day, never below 1', () => {
    expect(nextStreakAfterReconcile(10, 2)).toBe(8);
    expect(nextStreakAfterReconcile(1, 5)).toBe(1);
  });

  it('leaves the streak as it is on the same day', () => {
    expect(nextStreakAfterReconcile(7, 0)).toBe(7);
  });
});

describe('dayGap', () => {
  it('counts calendar days, ignoring the time of day', () => {
    expect(dayGap(new Date(2026, 0, 1, 23, 0), new Date(2026, 0, 2, 1, 0))).toBe(1);
    expect(dayGap(NOON(2026, 1, 1), NOON(2026, 1, 4))).toBe(3);
  });
});

describe('reconcile', () => {
  const now = NOON(2026, 12, 10);

  it('does not save a mismatch and reports the difference', () => {
    const outcome = reconcile(EMPTY_STREAK, 10_000, 10_600, now);
    expect(outcome).toEqual({ matched: false, differencePaise: 600 });
  });

  it('accepts a balance within ₹5 and starts the streak', () => {
    const outcome = reconcile(EMPTY_STREAK, 10_400, 10_000, now);
    expect(outcome.matched).toBe(true);
    if (outcome.matched) {
      expect(outcome.state.currentStreak).toBe(1);
      expect(outcome.state.totalDays).toBe(1);
      expect(outcome.state.history).toEqual(['2026-12-10']);
    }
  });

  it('counts a second reconcile on the same day only once', () => {
    const first = reconcile(EMPTY_STREAK, 0, 0, now);
    if (!first.matched) throw new Error('expected a match');
    const second = reconcile(first.state, 0, 0, NOON(2026, 12, 10));
    if (!second.matched) throw new Error('expected a match');
    expect(second.state.totalDays).toBe(1);
    expect(second.state.currentStreak).toBe(1);
  });

  it('extends the streak on consecutive days', () => {
    const day1 = reconcile(EMPTY_STREAK, 0, 0, NOON(2026, 12, 9));
    if (!day1.matched) throw new Error('expected a match');
    const day2 = reconcile(day1.state, 0, 0, now);
    if (!day2.matched) throw new Error('expected a match');
    expect(day2.state.currentStreak).toBe(2);
    expect(day2.state.longestStreak).toBe(2);
  });

  it('restarts a lapsed streak from 1, not from the old count', () => {
    const lapsed: StreakState = {
      currentStreak: 10,
      longestStreak: 10,
      totalDays: 12,
      history: ['2026-12-01'],
      lastReconciled: NOON(2026, 12, 7).toISOString(),
      recoveryMonth: null,
    };
    const outcome = reconcile(lapsed, 0, 0, now);
    if (!outcome.matched) throw new Error('expected a match');
    expect(outcome.state.currentStreak).toBe(1);
    expect(outcome.state.longestStreak).toBe(10);
  });
});

describe('streak state', () => {
  it('is broken after more than one missed day and shows as 0', () => {
    const state: StreakState = { ...EMPTY_STREAK, currentStreak: 5, lastReconciled: NOON(2026, 12, 7).toISOString() };
    expect(isStreakBroken(state, NOON(2026, 12, 10))).toBe(true);
    expect(effectiveStreak(state, NOON(2026, 12, 10))).toBe(0);
  });

  it('is not broken the day after a reconcile', () => {
    const state: StreakState = { ...EMPTY_STREAK, currentStreak: 5, lastReconciled: NOON(2026, 12, 9).toISOString() };
    expect(isStreakBroken(state, NOON(2026, 12, 10))).toBe(false);
    expect(effectiveStreak(state, NOON(2026, 12, 10))).toBe(5);
  });
});

describe('monthConsistency', () => {
  it('is the share of days so far this month that were reconciled', () => {
    const state: StreakState = { ...EMPTY_STREAK, history: ['2026-12-01', '2026-12-02', '2026-11-30'] };
    expect(monthConsistency(state, NOON(2026, 12, 4))).toBe(50);
  });
});

describe('reconcileSummary', () => {
  it('adds opening balances and earlier transactions, then today’s income and expense', () => {
    const now = NOON(2026, 12, 10);
    const accounts = [{ openingPaise: 100_000 }, { openingPaise: 50_000 }];
    const txns = [
      txn({ id: 'a', type: 'expense', amountPaise: 20_000, occurredOn: NOON(2026, 12, 9) }),
      txn({ id: 'b', type: 'income', amountPaise: 5_000, occurredOn: NOON(2026, 12, 10) }),
      txn({ id: 'c', type: 'expense', amountPaise: 1_000, occurredOn: NOON(2026, 12, 10) }),
      txn({ id: 'd', type: 'expense', amountPaise: 9_999, occurredOn: NOON(2026, 12, 11) }),
    ];
    const s = reconcileSummary(accounts, txns, now);
    expect(s.openingPaise).toBe(130_000);
    expect(s.incomePaise).toBe(5_000);
    expect(s.expensePaise).toBe(1_000);
    expect(s.expectedPaise).toBe(134_000);
  });
});
