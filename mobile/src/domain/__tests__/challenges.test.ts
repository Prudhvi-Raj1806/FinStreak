import type { Txn } from '../activity';
import { join, noSpendProgress, parseChallenges, week52Progress, weekAmount } from '../challenges';

const DEC_1 = new Date(2026, 11, 1, 20);
const spend = (day: number): Txn => ({
  id: String(day), type: 'expense', amountPaise: 100, category: 'Food', payee: '', accountId: null, occurredOn: new Date(2026, 11, day, 9),
});

it('joins a challenge once', () => {
  const once = join([], 'week52', DEC_1);
  expect(once).toEqual([{ id: 'week52', startedOn: '2026-12-01', weeksSaved: [] }]);
  expect(join(once, 'week52', new Date(2027, 0, 1))).toEqual(once);
});

it('counts only the weeks the user confirmed, and asks for the earliest one missed', () => {
  const c = { id: 'week52' as const, startedOn: '2026-12-01', weeksSaved: [1, 3] };
  expect(week52Progress(c, new Date(2026, 11, 7))).toMatchObject({ week: 1, nextWeek: null });
  expect(week52Progress(c, new Date(2026, 11, 22))).toEqual({ week: 4, savedPaise: weekAmount(1) + weekAmount(3), nextWeek: 2, done: false });
  expect(week52Progress({ ...c, weeksSaved: [] }, new Date(2028, 5, 1)).week).toBe(52);
});

it('matches the old app: ₹6,840 by week 18 and ₹55,120 in a year', () => {
  const weeks = (n: number) => Array.from({ length: n }, (_, i) => i + 1);
  const at = (n: number) => week52Progress({ id: 'week52', startedOn: '2026-01-01', weeksSaved: weeks(n) }, DEC_1).savedPaise;
  expect(at(18)).toBe(684_000);
  expect(at(52)).toBe(5_512_000);
});

it('counts finished days without spending, and leaves today out', () => {
  const c = join([], 'noSpend', DEC_1)[0];
  expect(noSpendProgress(c, [], DEC_1)).toEqual({ count: 0, daysLeft: 30, status: 'running' });
  expect(noSpendProgress(c, [spend(2)], new Date(2026, 11, 5))).toEqual({ count: 3, daysLeft: 26, status: 'running' });
  expect(noSpendProgress(c, [], new Date(2026, 11, 11))).toMatchObject({ count: 10, status: 'done' });
  const busy = Array.from({ length: 30 }, (_, i) => spend(i + 1));
  expect(noSpendProgress(c, busy, new Date(2027, 1, 1))).toEqual({ count: 0, daysLeft: 0, status: 'missed' });
});

it('ignores saved data it cannot use', () => {
  expect(parseChallenges(null)).toEqual([]);
  expect(parseChallenges('{oops')).toEqual([]);
  expect(parseChallenges('[null,{"id":"other","startedOn":"2026-12-01"},{"id":"week52","startedOn":"soon"},{"id":"week52","startedOn":"2026-12-01","weeksSaved":[1,1,99,"2"]}]'))
    .toEqual([{ id: 'week52', startedOn: '2026-12-01', weeksSaved: [1] }]);
});
