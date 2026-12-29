import type { Txn } from '../activity';
import { activeFilterCount, applyActivityFilter, NO_FILTER, normaliseFilter } from '../activityFilter';

const txn = (id: string, over: Partial<Txn> = {}): Txn => ({
  id, type: 'expense', amountPaise: 10_000, category: 'Food & Drink', payee: 'Swiggy', accountId: 'hdfc',
  occurredOn: new Date(2026, 11, 10, 13, 0), ...over,
});

const LIST: Txn[] = [
  txn('food'),
  txn('pay', { type: 'income', amountPaise: 5_000_000, payee: 'Employer', occurredOn: new Date(2026, 11, 1) }),
  txn('trip', { amountPaise: 250_000, payee: 'IndiGo', accountId: 'sbi', tagId: 'family', occurredOn: new Date(2026, 10, 5) }),
  txn('out', { type: 'transfer_out', amountPaise: 90_000, payee: '', transferRef: 'r', occurredOn: new Date(2026, 11, 12) }),
  txn('in', { type: 'transfer_in', amountPaise: 90_000, payee: '', accountId: 'icici', transferRef: 'r', occurredOn: new Date(2026, 11, 12) }),
];
const ids = (over: Partial<typeof NO_FILTER>) => applyActivityFilter(LIST, { ...NO_FILTER, ...over }).map((t) => t.id);

it('shows everything once, newest first, when nothing is chosen', () => {
  expect(ids({})).toEqual(['out', 'food', 'pay', 'trip']);
  expect(activeFilterCount(NO_FILTER)).toBe(0);
});

it('sorts by date and by amount', () => {
  expect(ids({ sort: 'oldest' })).toEqual(['trip', 'pay', 'food', 'out']);
  expect(ids({ sort: 'high' })).toEqual(['pay', 'trip', 'out', 'food']);
  expect(ids({ sort: 'low' })).toEqual(['food', 'out', 'trip', 'pay']);
});

it('filters by kind, name and tag', () => {
  expect(ids({ kinds: ['income', 'transfer'] })).toEqual(['out', 'pay']);
  expect(ids({ name: ' indi ' })).toEqual(['trip']);
  expect(ids({ tagIds: ['family', 'self'] })).toEqual(['trip']);
});

it('finds a transfer by either of its accounts', () => {
  expect(ids({ accountIds: ['icici'] })).toEqual(['out']);
  expect(ids({ accountIds: ['hdfc'] })).toEqual(['out', 'food', 'pay']);
});

it('includes both ends of the amount and date limits, whatever the time of day', () => {
  expect(ids({ minPaise: 90_000, maxPaise: 250_000 })).toEqual(['out', 'trip']);
  expect(ids({ from: new Date(2026, 11, 1, 23), to: new Date(2026, 11, 10) })).toEqual(['food', 'pay']);
});

it('puts limits entered the wrong way round in order', () => {
  const f = normaliseFilter({
    ...NO_FILTER, name: ' a ', minPaise: 500, maxPaise: 100, from: new Date(2026, 5, 2), to: new Date(2026, 5, 1),
  });
  expect(f).toMatchObject({ name: 'a', minPaise: 100, maxPaise: 500, from: new Date(2026, 5, 1), to: new Date(2026, 5, 2) });
  expect(activeFilterCount(f)).toBe(3);
});
