import type { Txn } from '../activity';
import { budgetAlert, budgetDetail } from '../budgetDetail';

const budget = { id: 'b', categoryName: 'Food', limitPaise: 100_000, year: 2026, month: 12 };
const txn = (paise: number, year: number, month: number, day: number, over: Partial<Txn> = {}): Txn => ({
  id: `${year}-${month}-${day}-${paise}`, type: 'expense', amountPaise: paise, category: 'Food', payee: 'Cafe', accountId: null,
  occurredOn: new Date(year, month - 1, day), ...over,
});
const money = (p: number) => `₹${p / 100}`;
const DEC_11 = new Date(2026, 11, 11);

it('says what is left and how much that is per day, counting today', () => {
  const d = budgetDetail(budget, [txn(10_000, 2026, 12, 2), txn(6_000, 2026, 12, 9), txn(5_000, 2026, 12, 3, { category: 'Travel' }), txn(9_000, 2026, 12, 4, { type: 'income' })], DEC_11);
  expect(d).toMatchObject({ spentPaise: 16_000, leftPaise: 84_000, usedPercent: 16, when: 'current', daysLeft: 21, perDayPaise: 4_000, status: 'on-track' });
  expect(d.txns.map((t) => t.occurredOn.getDate())).toEqual([9, 2]);
  expect(budgetAlert(d, money)).toBeNull();
});

it('does not judge the pace from one large payment, such as rent', () => {
  const d = budgetDetail(budget, [txn(90_000, 2026, 12, 1)], DEC_11);
  expect(d.projectedPaise).toBeNull();
  expect(d.status).toBe('on-track');
});

it('warns before the limit is reached when the pace is too high', () => {
  const d = budgetDetail(budget, [txn(20_000, 2026, 12, 2), txn(20_000, 2026, 12, 5), txn(15_000, 2026, 12, 9)], DEC_11);
  expect(d.projectedPaise).toBe(155_000);
  expect(d.status).toBe('heading-over');
  const alert = budgetAlert(d, money)!;
  expect(alert.title).toBe('Food is heading over budget');
  expect(alert.impact).toContain('₹1550, which is ₹550 over your plan');
  expect(alert.recommendation).toBe('Keep Food spending under ₹21.42/day for the remaining 21 days to stay on plan.');
});

it('describes a budget that is over, with the usual spend for comparison', () => {
  const spend = [txn(120_000, 2026, 12, 2), txn(60_000, 2026, 11, 2), txn(1_000, 2026, 10, 2, { category: 'Travel' })];
  const d = budgetDetail(budget, spend, DEC_11);
  // September has no records at all, so it does not pull the average down.
  expect(d.average).toEqual({ paise: 30_000, months: 2 });
  expect(d).toMatchObject({ status: 'over', perDayPaise: null });
  const alert = budgetAlert(d, money)!;
  expect(alert.evidence).toBe('You spent ₹1200 of your ₹1000 budget, across 1 payment. Your 2-month average is ₹300.');
  expect(alert.impact).toBe('You are ₹200 over your plan.');
});

it('has no days left in a past month and no daily amount in a future one', () => {
  expect(budgetDetail(budget, [], new Date(2027, 0, 5))).toMatchObject({ when: 'past', daysLeft: 0, perDayPaise: null });
  expect(budgetDetail(budget, [], new Date(2026, 10, 5))).toMatchObject({ when: 'future', perDayPaise: null });
});
