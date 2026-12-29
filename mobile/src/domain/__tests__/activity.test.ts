import { filterTxns, groupByMonth, isUncategorized, monthLabel, monthTotals, type Txn } from '../activity';

const txn = (over: Partial<Txn> & Pick<Txn, 'id'>): Txn => ({
  type: 'expense',
  amountPaise: 10000,
  category: 'Food',
  payee: 'Cafe',
  accountId: null,
  occurredOn: new Date(2026, 5, 10),
  ...over,
});

const sample: Txn[] = [
  txn({ id: 'a', payee: 'Swiggy', category: 'Food', occurredOn: new Date(2026, 5, 3) }),
  txn({ id: 'b', payee: 'IRCTC', category: 'Travel', occurredOn: new Date(2026, 5, 20) }),
  txn({ id: 'c', payee: 'Salary', type: 'income', category: 'Salary', amountPaise: 9000000, occurredOn: new Date(2026, 4, 28) }),
  txn({ id: 'd', payee: 'Zomato', category: 'Food', occurredOn: new Date(2026, 5, 12) }),
];

describe('filterTxns', () => {
  it('returns everything newest first for All with no query', () => {
    expect(filterTxns(sample, 'All', '').map((t) => t.id)).toEqual(['b', 'd', 'a', 'c']);
  });

  it('keeps only the chosen category', () => {
    expect(filterTxns(sample, 'Food', '').map((t) => t.id)).toEqual(['d', 'a']);
  });

  it('searches payee and category case-insensitively, ignoring surrounding spaces', () => {
    expect(filterTxns(sample, 'All', '  swiggy ').map((t) => t.id)).toEqual(['a']);
    expect(filterTxns(sample, 'All', 'travel').map((t) => t.id)).toEqual(['b']);
  });

  it('applies the category and the search together', () => {
    expect(filterTxns(sample, 'Food', 'zomato').map((t) => t.id)).toEqual(['d']);
    expect(filterTxns(sample, 'Travel', 'zomato')).toEqual([]);
  });

  it('does not modify the input array', () => {
    const copy = [...sample];
    filterTxns(sample, 'All', '');
    expect(sample).toEqual(copy);
  });
});

describe('monthLabel', () => {
  it('uses upper-case month name and year', () => {
    expect(monthLabel(new Date(2026, 5, 1))).toBe('JUNE 2026');
    expect(monthLabel(new Date(2025, 11, 31))).toBe('DECEMBER 2025');
  });
});

describe('groupByMonth', () => {
  it('starts a new section whenever the month changes', () => {
    const sorted = filterTxns(sample, 'All', '');
    const sections = groupByMonth(sorted);
    expect(sections.map((s) => s.label)).toEqual(['JUNE 2026', 'MAY 2026']);
    expect(sections[0].items.map((t) => t.id)).toEqual(['b', 'd', 'a']);
    expect(sections[1].items.map((t) => t.id)).toEqual(['c']);
  });

  it('returns no sections for an empty list', () => {
    expect(groupByMonth([])).toEqual([]);
  });
});

describe('monthTotals', () => {
  it('sums income and expense for the given month only', () => {
    const totals = monthTotals(sample, new Date(2026, 5, 15));
    expect(totals).toEqual({ incomePaise: 0, expensePaise: 30000 });
  });

  it('counts income in its own month', () => {
    const totals = monthTotals(sample, new Date(2026, 4, 1));
    expect(totals).toEqual({ incomePaise: 9000000, expensePaise: 0 });
  });

  it('returns zeros for a month with no activity', () => {
    expect(monthTotals(sample, new Date(2025, 0, 1))).toEqual({ incomePaise: 0, expensePaise: 0 });
  });
});

describe('isUncategorized', () => {
  it('catches a blank category and the "Other" the imports use when unsure', () => {
    expect(isUncategorized({ type: 'expense', category: 'Other' })).toBe(true);
    expect(isUncategorized({ type: 'income', category: ' ' })).toBe(true);
    expect(isUncategorized({ type: 'expense', category: 'Groceries' })).toBe(false);
  });

  it('never asks for a category on a transfer', () => {
    expect(isUncategorized({ type: 'transfer_out', category: '' })).toBe(false);
  });
});
