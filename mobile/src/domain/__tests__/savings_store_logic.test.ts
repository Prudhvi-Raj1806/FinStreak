import { cashEntriesFrom, pendingSweeps, type SavingsRule } from '../savings';

const rule = (over: Partial<SavingsRule> & Pick<SavingsRule, 'id' | 'type'>): SavingsRule => ({
  amountPaise: 1000,
  active: true,
  createdAt: new Date(2026, 5, 1),
  ...over,
});

describe('cashEntriesFrom', () => {
  it('marks expenses and income and keeps the date and amount', () => {
    const entries = cashEntriesFrom([
      { id: 'a', type: 'expense', amountPaise: 4500, occurredOn: new Date(2026, 5, 3) },
      { id: 'b', type: 'income', amountPaise: 90000, occurredOn: new Date(2026, 5, 1) },
    ]);
    expect(entries[0]).toEqual({ id: 'a', date: new Date(2026, 5, 3), amountPaise: 4500, isExpense: true, isIncome: false });
    expect(entries[1].isIncome).toBe(true);
  });
});

describe('savings sweeps from the ledger', () => {
  it('rounds each expense up and records it once', () => {
    const entries = cashEntriesFrom([
      { id: 'a', type: 'expense', amountPaise: 4530, occurredOn: new Date(2026, 5, 3) },
      { id: 'b', type: 'expense', amountPaise: 2000, occurredOn: new Date(2026, 5, 4) },
    ]);
    const r = rule({ id: 'r1', type: 'round_up', amountPaise: 1000 });
    const first = pendingSweeps([r], entries, new Set(), new Date(2026, 5, 10));
    expect(first.map((s) => [s.key, s.amountPaise])).toEqual([['ru_r1_a', 470]]);
    const applied = new Set(first.map((s) => s.key));
    expect(pendingSweeps([r], entries, applied, new Date(2026, 5, 10))).toEqual([]);
  });
});
