import { computeNetBalances, equalShares, suggestSettlements, ME } from '../split';

const d = new Date(2026, 0, 1);

describe('equalShares', () => {
  it('gives leftover paise to the first members in sorted order', () => {
    const shares = equalShares(100, [ME, 'a', 'b']);
    expect(shares).toEqual({ a: 34, b: 33, me: 33 });
    expect(Object.values(shares).reduce((s, v) => s + v, 0)).toBe(100);
  });
  it('returns nothing for no members', () => {
    expect(equalShares(500, [])).toEqual({});
  });
});

describe('computeNetBalances', () => {
  it('the payer is owed the bill minus their own share', () => {
    const net = computeNetBalances(
      [ME, 'a', 'b'],
      [{ id: 'd', groupId: 'g', amountPaise: 30000, paidBy: ME, sharedWith: [ME, 'a', 'b'], date: d }],
      [],
    );
    expect(net).toEqual({ me: 20000, a: -10000, b: -10000 });
  });
  it('a settlement reduces both sides', () => {
    const net = computeNetBalances(
      [ME, 'a'],
      [{ id: 'd', groupId: 'g', amountPaise: 20000, paidBy: ME, sharedWith: [ME, 'a'], date: d }],
      [{ id: 's', groupId: 'g', fromId: 'a', toId: ME, amountPaise: 10000, date: d }],
    );
    expect(net).toEqual({ me: 0, a: 0 });
  });
});

describe('suggestSettlements', () => {
  it('two debtors pay the single creditor', () => {
    const plan = suggestSettlements({ me: 20000, a: -10000, b: -10000 });
    expect(plan).toHaveLength(2);
    expect(plan.every((t) => t.toId === ME)).toBe(true);
    expect(plan.reduce((s, t) => s + t.amountPaise, 0)).toBe(20000);
  });
  it('applying the plan clears every balance', () => {
    const net = { me: 7300, a: -2100, b: -4000, c: 800, d: -2000 };
    const remaining = { ...net } as Record<string, number>;
    for (const t of suggestSettlements(net)) {
      remaining[t.fromId] += t.amountPaise;
      remaining[t.toId] -= t.amountPaise;
    }
    expect(Object.values(remaining).every((v) => v === 0)).toBe(true);
  });
});
