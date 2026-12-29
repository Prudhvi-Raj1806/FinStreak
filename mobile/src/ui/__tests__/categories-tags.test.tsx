import AccountsScreen from '@/app/accounts';
import ActivityScreen from '@/app/(tabs)/activity';
import AddTransactionScreen from '@/app/add-transaction';
import CategoriesScreen from '@/app/categories';
import { TransactionsProvider } from '@/data/transactions';
import type { Txn } from '@/domain/activity';
import { liveRows } from '@/sync/entities';
import { accountToRow, transactionToRow } from '@/sync/mapping';
import { createMemoryStore, type LocalStore } from '@/sync/store';
import { renderScreen } from '@/testing/render';
import { confirmAction } from '@/ui/confirm';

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
const add = (n: number, over: Partial<Txn>) => {
  const id = `11111111-1111-4111-8111-11111111111${n}`;
  const txn: Txn = { id, type: 'expense', amountPaise: 10_000, category: 'Groceries', payee: 'Shop', accountId: null, occurredOn: NOW, ...over };
  mockStore.upsertLocal('transactions', id, transactionToRow(txn, ''), NOW);
};
const show = (screen: React.ReactElement) => renderScreen(<TransactionsProvider uid="u">{screen}</TransactionsProvider>);
const names = (table: 'categories' | 'tags') => liveRows(mockStore.rows(table)).map((r) => r.name ?? r.label);

beforeEach(() => {
  mockStore = createMemoryStore();
});

it('makes a category from the picker and uses it at once', async () => {
  const ui = await show(<AddTransactionScreen />);
  await ui.press('Category');
  await ui.press('New Category');
  await ui.type('New Category', 'groceries');
  await ui.press('Create Category');
  expect(ui.has('A category with this name already exists.')).toBe(true);
  await ui.type('New Category', ' Subscriptions ');
  await ui.press('Create Category');
  expect(names('categories')).toEqual(['Subscriptions']);
  expect(ui.has('Create Category')).toBe(false);
  expect(ui.has('Subscriptions')).toBe(true);
  await ui.unmount();
});

it('makes a tag from the picker and uses it at once', async () => {
  const ui = await show(<AddTransactionScreen />);
  await ui.press('Tag');
  await ui.press('New Tag');
  await ui.type('New Tag', 'Roommates');
  await ui.press('Create Tag');
  expect(names('tags')).toEqual(['Roommates']);
  expect(ui.has('Roommates')).toBe(true);
  await ui.unmount();
});

it('asks before deleting a category', async () => {
  mockStore.upsertLocal('categories', 'c1', { id: 'c1', name: 'Hobby', type: 'expense', deleted_at: null }, NOW);
  const ui = await show(<CategoriesScreen />);
  (confirmAction as jest.Mock).mockResolvedValueOnce(false);
  await ui.press('Remove Hobby');
  expect(names('categories')).toEqual(['Hobby']);
  await ui.press('Remove Hobby');
  expect(names('categories')).toEqual([]);
  await ui.unmount();
});

it('keeps transactions nobody has categorized in their own tab', async () => {
  add(1, { payee: 'Big Bazaar' });
  add(2, { payee: 'Mystery UPI', category: 'Other' });
  const ui = await show(<ActivityScreen />);
  expect(ui.has('Categorized (1)')).toBe(true);
  expect(ui.has('Big Bazaar')).toBe(true);
  expect(ui.has('Mystery UPI')).toBe(false);
  await ui.press('Uncategorized (1)');
  expect(ui.has('Mystery UPI')).toBe(true);
  expect(ui.has('Big Bazaar')).toBe(false);
  // A search says which tab has the match.
  await ui.type('Search transactions', 'bazaar');
  expect(ui.has('Categorized (1)')).toBe(true);
  expect(ui.has('Uncategorized (0)')).toBe(true);
  expect(ui.has('No transactions match.')).toBe(true);
  await ui.unmount();
});

it('keeps the bank and number of an imported account when it is edited', async () => {
  const row = accountToRow({ id: 'a1', name: 'HDFC Bank XX4394', type: 'bank', openingPaise: 0, bankName: 'HDFC Bank', accountNumber: 'XX4394' });
  mockStore.upsertLocal('accounts', 'a1', row, NOW);
  const ui = await show(<AccountsScreen />);
  await ui.press('HDFC Bank XX4394');
  await ui.type('Account name', 'Salary account');
  await ui.press('Update Account');
  const saved = liveRows(mockStore.rows('accounts'))[0];
  expect([saved.name, saved.bank_name, saved.account_number]).toEqual(['Salary account', 'HDFC Bank', 'XX4394']);
  await ui.unmount();
});
