import { advanceDue, monthlyEquivalent, monthlyTotal, RecurringBill, sortedByDue, statusOf } from '../recurring';
import { advanceSipDate, allocationOf, Holding, summarize } from '../investments';

const now = new Date(2026, 11, 12, 10);
const bill = (id: string, due: Date, paise = 100000, active = true): RecurringBill =>
  ({ id, name: id, amountPaise: paise, frequency: 'monthly', nextDue: due, active });

describe('recurring', () => {
  it('advances due dates by frequency, clamping month ends', () => {
    expect(advanceDue(new Date(2027, 0, 31), 'monthly')).toEqual(new Date(2027, 1, 28));
    expect(advanceDue(new Date(2026, 10, 15), 'quarterly')).toEqual(new Date(2027, 1, 15));
    expect(advanceDue(new Date(2026, 11, 28), 'weekly')).toEqual(new Date(2027, 0, 4));
  });
  it('converts each frequency to a monthly figure', () => {
    expect(monthlyEquivalent(10000, 'weekly')).toBe(43333);
    expect(monthlyEquivalent(30000, 'quarterly')).toBe(10000);
    expect(monthlyEquivalent(120000, 'yearly')).toBe(10000);
  });
  it('totals active bills only', () => {
    expect(monthlyTotal([bill('rent', now, 2500000), bill('phone', now, 49900), bill('x', now, 999900, false)])).toBe(2549900);
  });
  it('classifies status', () => {
    expect(statusOf(bill('a', new Date(2026, 11, 11)), now)).toBe('overdue');
    expect(statusOf(bill('a', new Date(2026, 11, 12)), now)).toBe('dueSoon');
    expect(statusOf(bill('a', new Date(2026, 11, 19)), now)).toBe('dueSoon');
    expect(statusOf(bill('a', new Date(2026, 11, 20)), now)).toBe('upcoming');
    expect(statusOf(bill('a', new Date(2026, 11, 11), 1, false), now)).toBe('paused');
  });
  it('sorts soonest first', () => {
    expect(sortedByDue([bill('late', new Date(2027, 2, 1)), bill('soon', new Date(2026, 11, 13))]).map((b) => b.id)).toEqual(['soon', 'late']);
  });
});

describe('investments', () => {
  const holdings: Holding[] = [
    { id: 'a', type: 'stock', investedPaise: 100000, currentPaise: 120000 },
    { id: 'b', type: 'fixed_deposit', investedPaise: 50000, currentPaise: 51000 },
  ];
  it('summarizes invested, current and gain', () => {
    const s = summarize(holdings);
    expect(s.investedPaise).toBe(150000);
    expect(s.currentPaise).toBe(171000);
    expect(s.gainPercent.toFixed(1)).toBe('14.0');
  });
  it('allocates by type, largest first, skipping empty types', () => {
    const slices = allocationOf([
      { id: 'a', type: 'fixed_deposit', investedPaise: 0, currentPaise: 40000 },
      { id: 'b', type: 'stock', investedPaise: 0, currentPaise: 60000 },
      { id: 'c', type: 'stock', investedPaise: 0, currentPaise: 20000 },
      { id: 'd', type: 'gold', investedPaise: 0, currentPaise: 0 },
    ]);
    expect(slices.map((s) => s.type)).toEqual(['stock', 'fixed_deposit']);
    expect(slices[0].fraction).toBeCloseTo(2 / 3, 9);
  });
  it('advances SIP dates, rolling over month ends', () => {
    expect(advanceSipDate(new Date(2026, 11, 28), 'weekly')).toEqual(new Date(2027, 0, 4));
    expect(advanceSipDate(new Date(2026, 11, 15), 'monthly')).toEqual(new Date(2027, 0, 15));
  });
});
