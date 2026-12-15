import {
  categoryBreakdown,
  forecastMonth,
  monthPatterns,
  monthTotal,
  monthSummaryText,
  percentChange,
  recurringPayees,
  shiftMonth,
  txnsInMonth,
} from '@/domain/insights';
import type { Txn } from '@/domain/activity';

const fmt = (paise: number) => `₹${(paise / 100).toFixed(0)}`;

function txn(id: string, type: 'expense' | 'income', rupees: number, category: string, payee: string, y: number, m: number, d: number): Txn {
  return {
    id,
    type,
    amountPaise: rupees * 100,
    category,
    payee,
    accountId: null,
    occurredOn: new Date(y, m, d),
  };
}

// Reference month: June 2026 (month index 5). "now" is 15 June.
const JUNE = new Date(2026, 5, 1);
const NOW = new Date(2026, 5, 15);

const txns: Txn[] = [
  txn('i1', 'income', 50000, 'Salary', 'Acme', 2026, 5, 1),
  txn('e1', 'expense', 6000, 'Rent', 'Landlord', 2026, 5, 2),
  txn('e2', 'expense', 2000, 'Food', 'Swiggy', 2026, 5, 5),
  txn('e3', 'expense', 1000, 'Food', 'Swiggy', 2026, 5, 9),
  txn('e4', 'expense', 500, 'Travel', 'Uber', 2026, 4, 20),
  txn('e5', 'expense', 300, 'Travel', 'Uber', 2026, 3, 11),
  txn('e6', 'expense', 1000, 'Food', 'Swiggy', 2026, 4, 4),
  txn('o1', 'expense', 2000, 'Other', '', 2026, 5, 12),
  txn('z1', 'expense', 9999, 'Food', 'Old', 2025, 5, 1),
];

describe('monthly window and totals', () => {
  it('keeps only transactions inside the month', () => {
    expect(txnsInMonth(txns, JUNE).map((t) => t.id)).toEqual(['i1', 'e1', 'e2', 'e3', 'o1']);
  });

  it('totals income, expense, net and savings rate', () => {
    const t = monthTotal(txns, JUNE);
    expect(t.incomePaise).toBe(5_000_000);
    expect(t.expensePaise).toBe(1_100_000);
    expect(t.netPaise).toBe(3_900_000);
    expect(t.savingsRate).toBeCloseTo(0.78);
  });

  it('has no savings rate when there is no income', () => {
    expect(monthTotal([txn('e', 'expense', 10, 'Food', 'x', 2026, 5, 1)], JUNE).savingsRate).toBeNull();
  });

  it('shifts months across a year boundary', () => {
    expect(shiftMonth(new Date(2026, 0, 15), -1).getMonth()).toBe(11);
    expect(shiftMonth(new Date(2026, 0, 15), -1).getFullYear()).toBe(2025);
  });
});

describe('category breakdown', () => {
  it('sorts expenses by amount and gives shares of the total', () => {
    const lines = categoryBreakdown(txns, JUNE, 'expense');
    expect(lines.map((l) => l.label)).toEqual(['Rent', 'Food', 'Other']);
    expect(lines[0].share).toBeCloseTo(6000 / 11000);
    expect(lines.reduce((s, l) => s + l.share, 0)).toBeCloseTo(1);
  });

  it('files blank categories under Other', () => {
    expect(categoryBreakdown([txn('x', 'expense', 5, '', 'p', 2026, 5, 1)], JUNE, 'expense')[0].label).toBe('Other');
  });
});

describe('forecast', () => {
  it('projects this month at the daily average so far', () => {
    const f = forecastMonth(txns, NOW);
    expect(f.spentSoFarPaise).toBe(1_100_000);
    expect(f.daysElapsed).toBe(15);
    expect(f.daysInMonth).toBe(30);
    expect(f.dailyAveragePaise).toBe(73_333);
    expect(f.projectedPaise).toBe(2_199_990);
  });

  it('counts the whole month for a past month', () => {
    const f = forecastMonth(txns, new Date(2025, 0, 10));
    expect(f.daysInMonth).toBe(31);
    expect(f.daysElapsed).toBe(10);
  });
});

describe('percentChange', () => {
  it('returns null when there is nothing to compare with', () => {
    expect(percentChange(0, 100)).toBeNull();
  });

  it('rounds the change', () => {
    expect(percentChange(1000, 1500)).toBe(50);
    expect(percentChange(1000, 750)).toBe(-25);
  });
});

describe('recurring payees', () => {
  it('finds payees in at least the given number of the last six months', () => {
    // Swiggy: June and May. Uber: May and April. Landlord: June only.
    expect(recurringPayees(txns, JUNE, 2)).toEqual(['Swiggy', 'Uber']);
    expect(recurringPayees(txns, JUNE, 3)).toEqual([]);
    const more = [
      ...txns,
      txn('n1', 'expense', 100, 'Music', 'Spotify', 2026, 2, 1),
      txn('n2', 'expense', 100, 'Music', 'Spotify', 2026, 3, 1),
      txn('n3', 'expense', 100, 'Music', 'Spotify', 2026, 4, 1),
    ];
    expect(recurringPayees(more, JUNE, 3)).toEqual(['Spotify']);
  });
});

describe('monthPatterns', () => {
  it('describes the top category, the change and the savings rate', () => {
    const cards = monthPatterns(txns, JUNE, fmt);
    const titles = cards.map((c) => c.title);
    expect(titles).toContain('Most spent on Rent');
    expect(titles).toContain('Good savings rate');
    expect(titles).toContain('Biggest single expense');
    const change = cards.find((c) => c.title === 'Spending is up' || c.title === 'Spending is down');
    expect(change).toBeDefined();
  });

  it('returns nothing for an empty month', () => {
    expect(monthPatterns([], JUNE, fmt)).toEqual([]);
  });
});

describe('monthSummaryText', () => {
  it('lists the totals and the top categories', () => {
    const text = monthSummaryText(txns, JUNE, fmt);
    expect(text).toContain('Income: ₹50000');
    expect(text).toContain('Expenses: ₹11000');
    expect(text).toContain('- Rent: ₹6000 (1 transactions)');
  });
});
