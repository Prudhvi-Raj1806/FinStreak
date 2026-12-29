import type { Txn } from '../activity';
import { buildReport, rangeFor, reportCsv, customRange, txnsToSpendRows } from '../reports';
import { checkSplit, spendTxns, splitMatches } from '../transactionSplits';
import { spendBy } from '../spend';
import { resolveTag, TransactionTag } from '../tags';

const now = new Date(2026, 11, 12);
const txn = (id: string, type: Txn['type'], paise: number, date: Date, cat = 'Food', payee = 'Swiggy'): Txn =>
  ({ id, type, amountPaise: paise, category: cat, occurredOn: date, payee, accountId: null });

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
    const r = buildReport(txnsToSpendRows(txns), range);
    expect(r.incomePaise).toBe(500000);
    expect(r.expensePaise).toBe(180000);
    expect(r.transactionCount).toBe(4);
    expect(r.savingsRate).toBeCloseTo(64, 9);
  });
  it('has a bar for every month, even empty ones', () => {
    const r = buildReport(txnsToSpendRows(txns), range);
    expect(r.months.map((m) => m.month.getMonth())).toEqual([9, 10, 11]);
    expect(r.months[1].expensePaise).toBe(0);
  });
  it('breaks spending down by category and merchant', () => {
    const r = buildReport(txnsToSpendRows(txns), range);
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
  const lines = [
    { category: 'Groceries', amountPaise: 80000, note: '' },
    { category: 'Shopping', amountPaise: 40000, note: 'gift' },
  ];
  it('a valid split counts in its parts', () => {
    expect(splitMatches(base, lines)).toBe(true);
    const spend = spendTxns([base], new Map([['t', lines]]));
    expect(spend.map((r) => [r.id, r.category, r.amountPaise])).toEqual([['t', 'Groceries', 80000], ['t', 'Shopping', 40000]]);
  });
  it('a split that no longer matches is ignored', () => {
    const changed = { ...base, amountPaise: 150000 };
    expect(spendTxns([changed], new Map([['t', lines]]))).toEqual([changed]);
  });
  it('needs at least two parts, each above zero', () => {
    expect(splitMatches(base, [{ ...lines[0], amountPaise: 120000 }])).toBe(false);
    expect(splitMatches(base, [{ ...lines[0], amountPaise: 120000 }, { ...lines[1], amountPaise: 0 }])).toBe(false);
  });
  it('a report counts a split payment once, in each of its categories', () => {
    const r = buildReport(txnsToSpendRows(spendTxns([base], new Map([['t', lines]]))), rangeFor('thisMonth', now));
    expect(r.transactionCount).toBe(1);
    expect(r.categories.map((c) => [c.label, c.paise])).toEqual([['Groceries', 80000], ['Shopping', 40000]]);
    expect(r.merchants).toEqual([{ label: 'Big Bazaar', paise: 120000, count: 1 }]);
  });
  it('says how much is left, or how far over the parts are', () => {
    expect(checkSplit(1000, [600, 400])).toEqual({ ok: true });
    expect(checkSplit(1000, [600])).toEqual({ ok: false, leftPaise: 400 });
    expect(checkSplit(1000, [600, 500])).toEqual({ ok: false, leftPaise: -100 });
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
