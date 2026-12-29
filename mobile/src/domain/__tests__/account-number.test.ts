import { accountNumberFor, lastFour, type Account } from '../accounts';
import { findAccount } from '../intake';
import { monthTrend, type SpendRow } from '../reports';

const account = (over: Partial<Account>): Account => ({ id: 'a', name: 'Savings', type: 'bank', openingPaise: 0, ...over });

describe('the last four digits', () => {
  it('keeps the stored number when the box is unchanged', () => {
    expect(lastFour('XX4394')).toBe('4394');
    expect(accountNumberFor('4394', 'XX4394')).toBe('XX4394');
    expect(accountNumberFor('5678', '919010012345678')).toBe('919010012345678');
    expect(accountNumberFor('', null)).toBeNull();
  });

  it('stores a new number the way the imports write it, and can clear it', () => {
    expect(accountNumberFor('1111', 'XX4394')).toBe('XX1111');
    expect(accountNumberFor('', 'XX4394')).toBeNull();
  });
});

describe('findAccount for an account typed in by hand', () => {
  it('matches on the digits when the name mentions the bank', () => {
    const mine = account({ name: 'My HDFC savings', accountNumber: 'XX4394' });
    expect(findAccount([mine], 'HDFC Bank', 'XX4394')).toBe(mine);
    expect(findAccount([mine], 'HDFC Bank', 'XX1111')).toBeNull();
  });

  it('does not match another bank because both say "bank"', () => {
    const mine = account({ name: 'Axis Bank savings', accountNumber: 'XX4394' });
    expect(findAccount([mine], 'HDFC Bank', 'XX4394')).toBeNull();
  });
});

it('monthTrend gives six months, with zero for a quiet one', () => {
  const row = (type: 'income' | 'expense', paise: number, date: Date) => ({ transactionId: 'x', type, paise, date }) as SpendRow;
  const now = new Date(2027, 1, 10);
  const trend = monthTrend([row('income', 500, new Date(2026, 8, 1)), row('expense', 200, new Date(2027, 1, 3)), row('expense', 9, new Date(2026, 7, 31))], now);
  expect(trend.map((m) => [m.month.getMonth(), m.incomePaise, m.expensePaise])).toEqual([
    [8, 500, 0], [9, 0, 0], [10, 0, 0], [11, 0, 0], [0, 0, 0], [1, 0, 200],
  ]);
});
