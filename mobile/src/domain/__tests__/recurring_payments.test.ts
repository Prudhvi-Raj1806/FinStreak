import { formatIsoDate, parseIsoDate } from '../dates';
import { payBill, type StoredBill } from '../recurring';

const rent: StoredBill = {
  id: 'r1',
  name: 'House rent',
  amountPaise: 2500000,
  frequency: 'monthly',
  nextDue: new Date(2026, 0, 31),
  active: true,
  categoryName: 'Bills',
  accountId: 'acc-1',
};

describe('payBill', () => {
  it('records an expense on the bill account and moves the due date on', () => {
    const today = new Date(2026, 0, 30);
    const r = payBill(rent, today);
    expect(r.expense).toEqual({
      type: 'expense',
      amountPaise: 2500000,
      category: 'Bills',
      payee: 'House rent',
      accountId: 'acc-1',
      occurredOn: today,
    });
    // 31 Jan + 1 month clamps to 28 Feb 2026.
    expect(formatIsoDate(r.nextDue)).toBe('2026-02-28');
  });

  it('moves the due date without recording anything when there is no account', () => {
    const r = payBill({ ...rent, accountId: null, frequency: 'weekly', nextDue: new Date(2026, 5, 1) }, new Date(2026, 5, 1));
    expect(r.expense).toBeNull();
    expect(formatIsoDate(r.nextDue)).toBe('2026-06-08');
  });
});

describe('parseIsoDate and formatIsoDate', () => {
  it('round-trips a real date', () => {
    expect(formatIsoDate(parseIsoDate('2026-03-05') as Date)).toBe('2026-03-05');
  });

  it('rejects text that is not a real calendar date', () => {
    expect(parseIsoDate('2026-02-30')).toBeNull();
    expect(parseIsoDate('05/03/2026')).toBeNull();
    expect(parseIsoDate('')).toBeNull();
  });
});
