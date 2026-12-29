import ActivityScreen from '@/app/(tabs)/activity';
import type { Txn } from '@/domain/activity';
import { renderScreen } from '@/testing/render';
// This screen renders the whole list, which is slow when the full suite runs in parallel.
jest.setTimeout(20000);

const txn = (id: string, payee: string, amountPaise: number, over: Partial<Txn> = {}): Txn => ({
  id, type: 'expense', amountPaise, category: 'Shopping', payee, accountId: 'a1', occurredOn: new Date(2026, 11, 10), ...over,
});
const mockTxns = [
  txn('1', 'Alpha Store', 10_000),
  txn('2', 'Beta Store', 90_000, { occurredOn: new Date(2026, 10, 3) }),
  txn('3', 'Gamma Pay', 50_000, { type: 'income' }),
];
let mockPremium = false;

jest.mock('@/data/transactions', () => ({
  useLedger: () => ({ txns: mockTxns, splits: new Map(), accounts: [{ id: 'a1', name: 'HDFC Bank', type: 'bank', openingPaise: 0 }], bills: [], customTags: [] }),
}));
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('@/premium/usePremium', () => ({ usePremium: () => mockPremium }));
jest.mock('@/ui/TransactionDetailSheet', () => ({ TransactionDetailSheet: () => null }));
jest.mock('@/ui/AddFab', () => ({ AddFab: () => null }));
jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null, MaterialIcons: () => null }));

const order = (text: string) => ['Alpha', 'Beta', 'Gamma'].filter((n) => text.includes(n)).sort((a, b) => text.indexOf(a) - text.indexOf(b));

beforeEach(() => (mockPremium = false));

it('filters and sorts the list only when the choices are applied, and clears them', async () => {
  const ui = await renderScreen(<ActivityScreen />);
  expect(ui.has('NOVEMBER 2026')).toBe(true);

  await ui.press('Filter & sort');
  await ui.press('High → Low');
  await ui.press('Expense');
  expect(ui.has('Gamma')).toBe(true);
  await ui.press('Apply filters');
  expect(order(ui.text())).toEqual(['Beta', 'Alpha']);
  expect(ui.has('NOVEMBER 2026')).toBe(false);

  await ui.press('Filter & sort, 2 in use');
  await ui.press('Clear all');
  await ui.press('Apply filters');
  expect(order(ui.text())).toContain('Gamma');
  await ui.unmount();
});

it('keeps the sheet open and explains an amount that is not a number', async () => {
  const ui = await renderScreen(<ActivityScreen />);
  await ui.press('Filter & sort');
  await ui.type('Minimum amount in rupees', 'abc');
  await ui.press('Apply filters');
  expect(ui.has('Enter amounts as numbers')).toBe(true);
  await ui.type('Minimum amount in rupees', '600');
  await ui.press('Apply filters');
  expect(order(ui.text())).toEqual(['Beta']);
  await ui.unmount();
});

it('opens the sheet from the premium Custom chip', async () => {
  mockPremium = true;
  const ui = await renderScreen(<ActivityScreen />);
  await ui.press('Custom');
  expect(ui.has('Apply filters')).toBe(true);
  await ui.unmount();
});
