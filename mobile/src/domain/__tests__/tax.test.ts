import type { SpendRow } from '../reports';
import {
  financialYearLabel,
  financialYearRange,
  financialYearStart,
  recentFinancialYears,
  taxSummary,
} from '../tax';

const row = (over: Partial<SpendRow> & Pick<SpendRow, 'date' | 'categoryName' | 'paise'>): SpendRow => ({
  transactionId: `t-${Math.random()}`,
  type: 'expense',
  categoryId: over.categoryName,
  payee: 'Payee',
  ...over,
});

describe('financial year', () => {
  it('starts on 1 April and is named for the year it starts in', () => {
    expect(financialYearStart(new Date(2026, 2, 31))).toBe(2025);
    expect(financialYearStart(new Date(2026, 3, 1))).toBe(2026);
    expect(financialYearStart(new Date(2027, 0, 15))).toBe(2026);
  });

  it('runs from 1 April to the day before the next 1 April', () => {
    const range = financialYearRange(2026);
    expect(range.start).toEqual(new Date(2026, 3, 1));
    expect(range.end).toEqual(new Date(2027, 3, 1));
  });

  it('labels and lists the recent years, current first', () => {
    expect(financialYearLabel(2026)).toBe('FY 2026-27');
    expect(financialYearLabel(2099)).toBe('FY 2099-00');
    expect(recentFinancialYears(new Date(2026, 11, 30), 3)).toEqual([2026, 2025, 2024]);
  });
});

describe('taxSummary', () => {
  const rows: SpendRow[] = [
    row({ date: new Date(2026, 3, 30), categoryName: 'Salary', paise: 10_000_000, type: 'income', payee: 'Employer' }),
    row({ date: new Date(2026, 4, 10), categoryName: 'Insurance', paise: 500_000 }),
    row({ date: new Date(2026, 5, 1), categoryName: 'Health', paise: 120_000 }),
    row({ date: new Date(2027, 1, 1), categoryName: 'Education', paise: 300_000 }),
    row({ date: new Date(2026, 6, 1), categoryName: 'Food & Drink', paise: 80_000 }),
    // The next financial year, and a transfer, are not counted.
    row({ date: new Date(2027, 3, 2), categoryName: 'Health', paise: 999 }),
    row({ date: new Date(2026, 7, 1), categoryName: 'Insurance', paise: 777, type: 'transfer_out' }),
  ];

  it('totals income and spending inside the financial year only', () => {
    const { report } = taxSummary(rows, 2026);
    expect(report.incomePaise).toBe(10_000_000);
    expect(report.expensePaise).toBe(500_000 + 120_000 + 300_000 + 80_000);
    expect(report.transactionCount).toBe(5);
  });

  it('totals the tax-related categories, largest first', () => {
    const { taxRelated, taxRelatedPaise } = taxSummary(rows, 2026);
    expect(taxRelated.map((c) => [c.label, c.paise])).toEqual([
      ['Insurance', 500_000],
      ['Education', 300_000],
      ['Health', 120_000],
    ]);
    expect(taxRelatedPaise).toBe(920_000);
  });

  it('has nothing tax-related when there is no such spending', () => {
    const { taxRelated, taxRelatedPaise } = taxSummary([row({ date: new Date(2026, 4, 1), categoryName: 'Food & Drink', paise: 5_000 })], 2026);
    expect(taxRelated).toEqual([]);
    expect(taxRelatedPaise).toBe(0);
  });
});
