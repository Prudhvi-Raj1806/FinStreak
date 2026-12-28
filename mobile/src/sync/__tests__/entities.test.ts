import {
  billFromRow,
  billToRow,
  budgetFromRow,
  budgetToRow,
  categoryFromRow,
  categoryToRow,
  contributionFromRow,
  contributionToRow,
  goalFromRow,
  goalToRow,
  holdingFromRow,
  holdingToRow,
  liveRows,
  loanFromRow,
  loanToRow,
  parseServerDate,
  savingsRuleFromRow,
  savingsRuleToRow,
  sipFromRow,
  sipToRow,
  streakFromRows,
  streakRowId,
  streakToRow,
  tagFromRow,
  tagToRow,
} from '../entities';
import { EMPTY_STREAK } from '@/domain/streak';
import type { ServerRow } from '../store';

/** Pretends the server returned this row: bigints and numerics come back as strings. */
function fromServer(row: ServerRow): ServerRow {
  const out: ServerRow = {};
  for (const [k, v] of Object.entries(row)) {
    out[k] = typeof v === 'number' ? String(v) : v;
  }
  return out;
}

describe('parseServerDate', () => {
  it('reads a date or a timestamp that starts with one as a local calendar day', () => {
    const d = parseServerDate('2026-12-20T00:00:00.000Z');
    expect([d.getFullYear(), d.getMonth(), d.getDate()]).toEqual([2026, 11, 20]);
    expect(parseServerDate('2027-01-05').getDate()).toBe(5);
  });
});

describe('row mappers round-trip', () => {
  it('budgets', () => {
    const b = { id: 'b1', categoryName: 'Food', limitPaise: 500000, year: 2026, month: 12 };
    expect(budgetFromRow(fromServer(budgetToRow(b)))).toEqual(b);
  });

  it('goals, with and without a target date', () => {
    const g = { id: 'g1', name: 'Goa trip', targetPaise: 2500000, targetDate: new Date(2027, 5, 30) };
    expect(goalFromRow(fromServer(goalToRow(g)))).toEqual(g);
    const open = { ...g, targetDate: null };
    expect(goalFromRow(fromServer(goalToRow(open)))).toEqual(open);
  });

  it('goal contributions keep their timestamp', () => {
    const c = { id: 'c1', goalId: 'g1', amountPaise: 5000, date: new Date('2026-12-14T10:00:00.000Z') };
    expect(contributionFromRow(fromServer(contributionToRow(c)))).toEqual(c);
  });

  it('recurring bills, with an account and without', () => {
    const bill = {
      id: 'r1',
      name: 'Rent',
      amountPaise: 2500000,
      frequency: 'monthly' as const,
      nextDue: new Date(2027, 0, 5),
      active: true,
      categoryName: 'Bills',
      accountId: 'a1',
    };
    expect(billFromRow(fromServer(billToRow(bill, 'HDFC')))).toEqual(bill);
    expect(billFromRow(fromServer(billToRow({ ...bill, accountId: null }, '')))).toEqual({ ...bill, accountId: null });
  });

  it('loans, including the reconciliation time', () => {
    const loan = {
      id: 'l1',
      name: 'Car',
      type: 'vehicle' as const,
      principalPaise: 100000000,
      outstandingPaise: 95000000,
      emiPaise: 2500000,
      interestRate: 8.5,
      tenureMonths: 48,
      remainingMonths: 48,
      startDate: new Date(2025, 0, 5),
      nextDueDate: new Date(2026, 11, 20),
      isActive: true,
      monthlyReconciledAt: new Date('2026-12-14T09:00:00.000Z'),
    };
    expect(loanFromRow(fromServer(loanToRow(loan)))).toEqual(loan);
  });

  it('holdings and SIPs', () => {
    const h = { id: 'h1', name: 'Index fund', type: 'mutual_fund' as const, investedPaise: 5000000, currentPaise: 5800000 };
    expect(holdingFromRow(fromServer(holdingToRow(h)))).toEqual(h);
    const s = { id: 's1', name: 'SIP', amountPaise: 500000, frequency: 'monthly' as const, nextDate: new Date(2027, 0, 5), active: false };
    expect(sipFromRow(fromServer(sipToRow(s)))).toEqual(s);
  });

  it('custom categories and tags', () => {
    const c = { id: 'c1', name: 'Pet food', type: 'expense' as const };
    expect(categoryFromRow(fromServer(categoryToRow(c)))).toEqual(c);
    const t = { id: 't1', label: 'Gym buddies', emoji: '🏋️' };
    expect(tagFromRow(fromServer(tagToRow(t)))).toEqual(t);
  });

  it('savings rules, round-up and monthly', () => {
    const roundUp = { id: 'r1', name: 'Coffee', type: 'round_up' as const, amountPaise: 1000, goalId: null, active: true, createdAt: new Date('2026-12-01T00:00:00.000Z') };
    expect(savingsRuleFromRow(fromServer(savingsRuleToRow(roundUp)))).toEqual({ ...roundUp, dayOfMonth: undefined });
    const monthly = { ...roundUp, id: 'r2', type: 'pay_day' as const, amountPaise: 500000, dayOfMonth: 5, goalId: 'g1' };
    expect(savingsRuleFromRow(fromServer(savingsRuleToRow(monthly)))).toEqual(monthly);
  });
});

describe('streak row', () => {
  it('round-trips the streak through the row', () => {
    const state = {
      currentStreak: 3,
      longestStreak: 5,
      totalDays: 9,
      history: ['2026-12-13', '2026-12-14'],
      lastReconciled: '2026-12-14T09:00:00.000Z',
      recoveryMonth: null,
    };
    const row = streakToRow('row-1', state);
    expect(row.id).toBe('row-1');
    expect(streakFromRows([{ ...row, updated_at: '2026-12-14T09:00:00.000Z' }])).toEqual(state);
  });

  it('reads an empty streak when there is no live row', () => {
    expect(streakFromRows([])).toEqual(EMPTY_STREAK);
    expect(streakFromRows([{ id: 'x', deleted_at: '2026-12-01T00:00:00.000Z' }])).toEqual(EMPTY_STREAK);
  });

  it('derives a different row id for each user', () => {
    expect(streakRowId('user-a')).not.toBe(streakRowId('user-b'));
    expect(streakRowId('user-a')).toBe(streakRowId('user-a'));
  });
});

describe('liveRows', () => {
  it('drops rows marked deleted and keeps the rest', () => {
    const rows: ServerRow[] = [
      { id: 'a', deleted_at: null },
      { id: 'b', deleted_at: '2026-12-14T00:00:00.000Z' },
      { id: 'c' },
    ];
    expect(liveRows(rows).map((r) => r.id)).toEqual(['a', 'c']);
  });
});
