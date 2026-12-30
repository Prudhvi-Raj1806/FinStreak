import { pendingSweeps, type CashEntry, type SavingsRule } from '../savings';

const rule = (over: Partial<SavingsRule>): SavingsRule => ({
  id: 'r1', type: 'weekly', amountPaise: 100_000, active: true, createdAt: new Date(2027, 0, 1), ...over,
});

describe('weekly savings rule', () => {
  it('records the amount once for each week from the start date', () => {
    const sweeps = pendingSweeps([rule({})], [], new Set(), new Date(2027, 0, 15));
    expect(sweeps.map((s) => s.amountPaise)).toEqual([100_000, 100_000, 100_000]);
    expect(sweeps.map((s) => s.key)).toEqual(['wk_r1_2027-1-1', 'wk_r1_2027-1-8', 'wk_r1_2027-1-15']);
  });

  it('skips weeks already recorded', () => {
    const sweeps = pendingSweeps([rule({})], [], new Set(['wk_r1_2027-1-8']), new Date(2027, 0, 15));
    expect(sweeps).toHaveLength(2);
  });
});

describe('salary share rule', () => {
  const salary: CashEntry = {
    id: 's1', date: new Date(2027, 0, 5), amountPaise: 5_000_000, isExpense: false, isIncome: true,
  };

  it('saves the share of each income credit', () => {
    const sweeps = pendingSweeps(
      [rule({ type: 'salary_percent', amountPaise: 0, percent: 10 })],
      [salary],
      new Set(),
      new Date(2027, 0, 10),
    );
    expect(sweeps).toEqual([expect.objectContaining({ key: 'sp_r1_s1', amountPaise: 500_000 })]);
  });

  it('ignores expenses and a rule with no share', () => {
    const expense: CashEntry = { ...salary, id: 'e1', isExpense: true, isIncome: false };
    expect(
      pendingSweeps([rule({ type: 'salary_percent', amountPaise: 0, percent: 10 })], [expense], new Set(), new Date(2027, 0, 10)),
    ).toEqual([]);
    expect(
      pendingSweeps([rule({ type: 'salary_percent', amountPaise: 0 })], [salary], new Set(), new Date(2027, 0, 10)),
    ).toEqual([]);
  });
});
