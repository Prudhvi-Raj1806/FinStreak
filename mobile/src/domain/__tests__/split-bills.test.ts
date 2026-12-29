import { ME, computeNetBalances, type SplitExpense } from '../split';
import { billsFrom, friendBalances, sharesByAmount, sharesByPercent } from '../splitBills';

const money = (p: number) => `₹${p / 100}`;
const DAY = new Date(2026, 11, 1);
const expense = (over: Partial<SplitExpense & { description: string }>) => ({
  id: 'e', groupId: 'g', amountPaise: 1000, paidBy: ME, sharedWith: [ME, 'a'], date: DAY, description: 'Dinner', ...over,
});

describe('uneven shares', () => {
  it('says how much is left over or too much', () => {
    expect(sharesByAmount(1000, { [ME]: 700, a: 200 }, money)).toEqual({ ok: false, error: '₹1 is still left to split.' });
    expect(sharesByAmount(1000, { [ME]: 700, a: 400 }, money)).toEqual({ ok: false, error: 'The shares are ₹1 more than the bill.' });
    expect(sharesByAmount(1000, { [ME]: 1000, a: 0 }, money)).toEqual({ ok: true, shares: { [ME]: 1000 } });
  });

  it('splits by percentage without losing a paisa', () => {
    const result = sharesByPercent(1000, { a: 33.33, b: 33.33, c: 33.34 });
    expect(result.ok && Object.values(result.shares).reduce((s, v) => s + v, 0)).toBe(1000);
    expect(sharesByPercent(1001, { a: 50, b: 50 })).toEqual({ ok: true, shares: { a: 501, b: 500 } });
    expect(sharesByPercent(1000, { a: 60, b: 30 })).toEqual({ ok: false, error: 'The percentages add up to 90%, not 100%.' });
  });
});

describe('billsFrom', () => {
  it('shows an uneven bill once, and leaves equal bills alone', () => {
    const rows = [
      expense({ id: '1', amountPaise: 700, sharedWith: [ME] }),
      expense({ id: '2', amountPaise: 300, sharedWith: ['a'] }),
      expense({ id: '3' }),
    ];
    expect(billsFrom(rows)).toMatchObject([
      { ids: ['1', '2'], amountPaise: 1000, shares: { [ME]: 700, a: 300 } },
      { ids: ['3'], amountPaise: 1000, shares: { [ME]: 500, a: 500 } },
    ]);
    expect(computeNetBalances([ME, 'a'], rows.slice(0, 2), [])).toEqual({ [ME]: 300, a: -300 });
  });

  it('keeps two bills with the same name at different times apart', () => {
    const later = new Date(DAY.getTime() + 1);
    expect(billsFrom([expense({ id: '1', sharedWith: ['a'] }), expense({ id: '2', sharedWith: ['a'], date: later })])).toHaveLength(2);
  });
});

it('friendBalances adds up a friend over several groups, and clearing them leaves nothing', () => {
  const groups = [{ id: 'g', name: 'Flat', memberIds: [ME, 'a'] }, { id: 'h', name: 'Trip', memberIds: [ME, 'a', 'b'] }];
  const rows = [
    expense({ id: '1' }), // a owes 500 in g
    expense({ id: '2', groupId: 'h', paidBy: 'a', amountPaise: 900, sharedWith: [ME, 'a', 'b'] }), // I owe a 300 in h
  ];
  const [a] = friendBalances(groups, rows, []);
  expect([a.friendId, a.paise, a.payments.length]).toEqual(['a', 200, 2]);
  const paid = a.payments.map((p, i) => ({ ...p, id: String(i), date: DAY }));
  expect(friendBalances(groups, rows, paid)).toEqual([]);
});
