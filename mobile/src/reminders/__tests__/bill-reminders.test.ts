import type { StoredBill } from '@/domain/recurring';
import { planBillReminders } from '../billReminders';

function bill(over: Partial<StoredBill> = {}): StoredBill {
  return {
    id: 'b1',
    name: 'Rent',
    amountPaise: 1200000,
    frequency: 'monthly',
    nextDue: new Date(2027, 0, 10),
    active: true,
    categoryName: 'Housing',
    accountId: null,
    ...over,
  };
}

describe('planBillReminders', () => {
  it('reminds at 9 AM the day before a bill is due', () => {
    const now = new Date(2027, 0, 8, 7, 0);
    const [plan] = planBillReminders([bill()], now);
    expect(plan.at).toEqual(new Date(2027, 0, 9, 9, 0));
    expect(plan.title).toBe('Rent ₹12,000.00 due tomorrow');
  });

  it('reminds on the day itself when the bill is due today, before 9 AM', () => {
    const now = new Date(2027, 0, 10, 7, 0);
    const [plan] = planBillReminders([bill()], now);
    expect(plan.at).toEqual(new Date(2027, 0, 10, 9, 0));
    expect(plan.title).toBe('Rent ₹12,000.00 due today');
  });

  it('skips a reminder whose time has already passed', () => {
    expect(planBillReminders([bill()], new Date(2027, 0, 10, 10, 0))).toEqual([]);
    expect(planBillReminders([bill()], new Date(2027, 0, 9, 10, 0))).toEqual([]);
  });

  it('skips paused bills and bills already past due', () => {
    expect(planBillReminders([bill({ active: false })], new Date(2027, 0, 8))).toEqual([]);
    expect(planBillReminders([bill({ nextDue: new Date(2027, 0, 5) })], new Date(2027, 0, 8))).toEqual([]);
  });

  it('gives each bill and due date its own key', () => {
    const plans = planBillReminders(
      [bill({ id: 'a' }), bill({ id: 'b', name: 'Loan EMI' })],
      new Date(2027, 0, 8),
    );
    expect(plans).toHaveLength(2);
    expect(new Set(plans.map((p) => p.key)).size).toBe(2);
  });
});
