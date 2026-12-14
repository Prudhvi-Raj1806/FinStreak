import { buildReport, rangeFor, reportCsv, customRange } from '../reports';
import { expandSpendRows, SplittableTxn, splitMatches } from '../transactionSplits';
import { spendBy } from '../spend';
import { resolveTag, TransactionTag } from '../tags';

const now = new Date(2026, 11, 12);
const txn = (id: string, type: string, paise: number, date: Date, cat = 'Food', payee = 'Swiggy'): SplittableTxn =>
  ({ id, type, amountPaise: paise, categoryId: cat.toLowerCase(), categoryName: cat, date, payee });

describe('reports', () => {
  const range = rangeFor('last3Months', now);
  const txns = [
    txn('1', 'income', 500000, new Date(2026, 9, 3), 'Salary', 'Acme'),
    txn('2', 'expense', 120000, new Date(2026, 9, 9), 'Rent', 'Landlord'),
    txn('3', 'expense', 45000, new Date(2026, 11, 2)),
    txn('4', 'expense', 15000, new Date(2026, 11, 4), 'Food', 'Zomato'),
    txn('5', 'transfer_out', 99999, new Date(2026, 11, 6), 'Transfer', ''),
    txn('6', 'expense', 77700, new Date(2026, 8, 30)),
  ];
  it('totals income and spending and excludes transfers and other periods', () => {
    const r = buildReport(expandSpendRows(txns, {}), range);
    expect(r.incomePaise).toBe(500000);
    expect(r.expensePaise).toBe(180000);
    expect(r.transactionCount).toBe(4);
    expect(r.savingsRate).toBeCloseTo(64, 9);
  });
  it('has a bar for every month, even empty ones', () => {
    const r = buildReport(expandSpendRows(txns, {}), range);
    expect(r.months.map((m) => m.month.getMonth())).toEqual([9, 10, 11]);
    expect(r.months[1].expensePaise).toBe(0);
  });
  it('breaks spending down by category and merchant', () => {
    const r = buildReport(expandSpendRows(txns, {}), range);
    expect(r.categories.map((c) => c.label)).toEqual(['Rent', 'Food']);
    expect(r.merchants[0].label).toBe('Landlord');
  });
  it('CSV has the header, ISO dates and escaped fields', () => {
    const csv = reportCsv([
      { transactionId: '1', type: 'expense', date: new Date(2026, 11, 2), categoryId: 'f', categoryName: 'Food', paise: 45050, payee: 'Cafe, "Central"' },
    ]);
    expect(csv).toBe('Date,Type,Category,Payee,Amount\n2026-12-02,Expense,Food,"Cafe, ""Central""",450.50\n');
  });
  it('custom ranges are inclusive and accept dates in either order', () => {
    const r = customRange(new Date(2026, 11, 20), new Date(2026, 11, 5));
    expect(r.start).toEqual(new Date(2026, 11, 5));
    expect(r.end).toEqual(new Date(2026, 11, 21));
  });
});

describe('splits', () => {
  const base = txn('t', 'expense', 120000, new Date(2026, 11, 5), 'Food', 'Big Bazaar');
  it('a valid split counts in its parts', () => {
    const lines = [
      { categoryId: 'groceries', categoryName: 'Groceries', amountPaise: 80000 },
      { categoryId: 'shopping', categoryName: 'Shopping', amountPaise: 40000 },
    ];
    expect(splitMatches(base, lines)).toBe(true);
    const rows = expandSpendRows([base], { t: lines });
    expect(rows.map((r) => r.categoryId)).toEqual(['groceries', 'shopping']);
  });
  it('a split that no longer matches is ignored', () => {
    const lines = [
      { categoryId: 'groceries', categoryName: 'Groceries', amountPaise: 80000 },
      { categoryId: 'shopping', categoryName: 'Shopping', amountPaise: 40000 },
    ];
    const rows = expandSpendRows([{ ...base, amountPaise: 150000 }], { t: lines });
    expect(rows).toHaveLength(1);
    expect(rows[0].categoryId).toBe('food');
  });
  it('needs at least two parts, each above zero', () => {
    expect(splitMatches(base, [{ categoryId: 'g', categoryName: 'G', amountPaise: 120000 }])).toBe(false);
    expect(splitMatches(base, [{ categoryId: 'g', categoryName: 'G', amountPaise: 120000 }, { categoryId: 's', categoryName: 'S', amountPaise: 0 }])).toBe(false);
  });
});

describe('spendBy and tags', () => {
  it('groups, sorts largest first and labels blanks', () => {
    const lines = spendBy(
      [{ l: 'Food', p: 50000 }, { l: 'Travel', p: 120000 }, { l: '', p: 1000 }, { l: 'Food', p: 25000 }],
      (x) => x.l,
      (x) => x.p,
      'Untagged',
    );
    expect(lines[0]).toEqual({ label: 'Travel', paise: 120000, count: 1 });
    expect(lines.find((l) => l.label === 'Food')).toEqual({ label: 'Food', paise: 75000, count: 2 });
    expect(lines.find((l) => l.label === 'Untagged')?.paise).toBe(1000);
  });
  it('resolves built-in tags first, then the user’s own', () => {
    const custom: TransactionTag[] = [{ id: 'tag_gym', label: 'Gym buddies', emoji: '🏋️' }];
    expect(resolveTag('family', custom)?.label).toBe('Family');
    expect(resolveTag('tag_gym', custom)?.label).toBe('Gym buddies');
    expect(resolveTag('tag_deleted', custom)).toBeNull();
  });
});
