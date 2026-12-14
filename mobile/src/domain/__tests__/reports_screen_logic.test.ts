import { buildReport, rangeFor, reportCsv, txnsToSpendRows } from '../reports';
import type { Txn } from '../activity';

const t = (over: Partial<Txn> & Pick<Txn, 'id'>): Txn => ({
  type: 'expense',
  amountPaise: 10000,
  category: 'Food',
  payee: 'Cafe',
  accountId: null,
  occurredOn: new Date(2026, 5, 10),
  ...over,
});

describe('report from ledger transactions', () => {
  const now = new Date(2026, 5, 15);
  const txns: Txn[] = [
    t({ id: '1', amountPaise: 50000, type: 'income', category: 'Salary', payee: 'ACME', occurredOn: new Date(2026, 5, 1) }),
    t({ id: '2', amountPaise: 20000, category: 'Food', payee: 'Swiggy', occurredOn: new Date(2026, 5, 3) }),
    t({ id: '3', amountPaise: 30000, category: 'Travel', payee: 'IRCTC', occurredOn: new Date(2026, 5, 4) }),
    t({ id: '4', amountPaise: 99999, category: 'Food', payee: 'Old', occurredOn: new Date(2026, 4, 30) }),
  ];

  it('totals income, spending and savings rate for this month', () => {
    const r = buildReport(txnsToSpendRows(txns), rangeFor('thisMonth', now));
    expect(r.incomePaise).toBe(50000);
    expect(r.expensePaise).toBe(50000);
    expect(r.netPaise).toBe(0);
    expect(r.savingsRate).toBe(0);
    expect(r.transactionCount).toBe(3);
  });

  it('ranks categories and merchants by spend', () => {
    const r = buildReport(txnsToSpendRows(txns), rangeFor('thisMonth', now));
    expect(r.categories.map((c) => [c.label, c.paise])).toEqual([
      ['Travel', 30000],
      ['Food', 20000],
    ]);
    expect(r.merchants.map((m) => m.label)).toEqual(['IRCTC', 'Swiggy']);
  });

  it('exports this period as CSV', () => {
    const r = buildReport(txnsToSpendRows(txns), rangeFor('thisMonth', now));
    expect(reportCsv(r.rows).split('\n')[0]).toBe('Date,Type,Category,Payee,Amount');
    expect(reportCsv(r.rows)).toContain('2026-06-03,Expense,Food,Swiggy,200.00');
  });
});
