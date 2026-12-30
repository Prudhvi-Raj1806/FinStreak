import { useLocalSearchParams } from 'expo-router';
import GroupDetailScreen from '@/app/split/[id]';
import SettleUpScreen from '@/app/split/settle-up';
import { TransactionsProvider } from '@/data/transactions';
import { ME } from '@/domain/split';
import { friendToRow, groupToRow, liveRows } from '@/sync/entities';
import { createMemoryStore, type LocalStore } from '@/sync/store';
import { renderScreen } from '@/testing/render';
jest.mock('@/auth/session', () => ({
  useSession: () => ({ uid: 'u1', displayName: 'Asha', getIdToken: async () => null }),
}));

jest.setTimeout(30000);

let mockStore: LocalStore;
jest.mock('@/sync/SyncProvider', () => {
  const React = jest.requireActual<typeof import('react')>('react');
  return {
    useSyncApi: () => {
      const [revision, bump] = React.useReducer((n: number) => n + 1, 0);
      return { store: mockStore, revision, touch: bump };
    },
  };
});
jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: () => true },
  useLocalSearchParams: jest.fn(() => ({})),
}));
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null, MaterialIcons: () => null }));
jest.mock('@/premium/usePremium', () => ({ usePremium: () => false }));
jest.mock('@/ui/confirm', () => ({ confirmAction: jest.fn(async () => true), notify: jest.fn() }));

const NOW = new Date();
const show = (screen: React.ReactElement) => renderScreen(<TransactionsProvider uid="u">{screen}</TransactionsProvider>);

beforeEach(() => {
  mockStore = createMemoryStore();
  mockStore.upsertLocal('split_friends', 'asha', friendToRow({ id: 'asha', name: 'Asha' }), NOW);
  mockStore.upsertLocal('split_groups', 'g', groupToRow({ id: 'g', name: 'Flat', memberIds: [ME, 'asha'] }), NOW);
  (useLocalSearchParams as jest.Mock).mockReturnValue({ id: 'g' });
});

it('saves uneven shares, shows them as one expense, and settles up with the friend', async () => {
  const group = await show(<GroupDetailScreen />);
  await group.press('+ Expense');
  await group.type('Expense description', 'Rent');
  await group.type('Amount in rupees', '1000');
  await group.press('Unequally');
  await group.type('Share for You', '700');
  await group.type('Share for Asha', '200');
  await group.press('Save expense');
  expect(group.has('₹100.00 is still left to split.')).toBe(true);
  await group.type('Share for Asha', '300');
  await group.press('Save expense');
  expect(liveRows(mockStore.rows('split_expenses'))).toHaveLength(2);
  expect(group.text().match(/Rent/g)).toHaveLength(1);
  expect(group.has('You ₹700.00 · Asha ₹300.00')).toBe(true);
  expect(group.has('owes ₹300.00')).toBe(true);
  await group.unmount();

  const settle = await show(<SettleUpScreen />);
  expect(settle.has('You are owed ₹300.00')).toBe(true);
  await settle.press('Settle up with Asha');
  expect(settle.has("You're all settled up!")).toBe(true);
  expect(liveRows(mockStore.rows('split_settlements')).map((r) => [r.from_key, r.to_key, r.amount_paise])).toEqual([['asha', ME, 30_000]]);
  await settle.unmount();
});

it('splits by percentage and deletes every row of the expense', async () => {
  const group = await show(<GroupDetailScreen />);
  await group.press('+ Expense');
  await group.type('Expense description', 'Wifi');
  await group.type('Amount in rupees', '500');
  await group.press('By %');
  await group.type('Share for You', '40');
  await group.type('Share for Asha', '60');
  await group.press('Save expense');
  expect(group.has('You ₹200.00 · Asha ₹300.00')).toBe(true);
  await group.press('Delete Wifi');
  expect(liveRows(mockStore.rows('split_expenses'))).toEqual([]);
  expect(group.has('No expenses yet.')).toBe(true);
  await group.unmount();
});
