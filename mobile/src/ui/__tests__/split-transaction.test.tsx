import { useLocalSearchParams } from 'expo-router';
import ActivityScreen from '@/app/(tabs)/activity';
import BudgetsScreen from '@/app/budgets';
import SplitTransactionScreen from '@/app/split-transaction';
import { TransactionsProvider } from '@/data/transactions';
import type { Txn } from '@/domain/activity';
import { budgetToRow, liveRows } from '@/sync/entities';
import { transactionToRow } from '@/sync/mapping';
import { createMemoryStore, type LocalStore } from '@/sync/store';
import { renderScreen } from '@/testing/render';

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

const ID = '11111111-1111-4111-8111-111111111111';
const NOW = new Date();
const bazaar: Txn = { id: ID, type: 'expense', amountPaise: 120_000, category: 'Shopping', payee: 'Big Bazaar', accountId: null, occurredOn: NOW };

beforeEach(() => {
  (useLocalSearchParams as jest.Mock).mockReturnValue({ id: ID });
  mockStore = createMemoryStore();
  mockStore.upsertLocal('transactions', ID, transactionToRow(bazaar, ''), NOW);
});

const show = (screen: React.ReactElement) => renderScreen(<TransactionsProvider uid="u">{screen}</TransactionsProvider>);
const lines = () =>
  liveRows(mockStore.rows('transaction_split_lines')).map((r) => [r.category_name, r.amount_paise, r.note]);

async function splitIt() {
  const ui = await show(<SplitTransactionScreen />);
  await ui.type('Amount for split 1', '800');
  await ui.press('Save Split');
  expect(ui.has('Choose a category for split 2.')).toBe(true);
  await ui.press('Category for split 2');
  await ui.press('Food & Drink');
  await ui.type('Amount for split 2', '300');
  await ui.press('Save Split');
  expect(ui.has('₹100.00 is still unallocated.')).toBe(true);
  expect(lines()).toEqual([]);
  await ui.type('Amount for split 2', '500');
  expect(ui.has('Split total is over the original amount by ₹100.00')).toBe(true);
  await ui.type('Amount for split 2', '400');
  await ui.type('Note for split 2', ' snacks ');
  await ui.press('Save Split');
  await ui.unmount();
}

it('saves a split only when the parts add up, and counts each part in its own budget', async () => {
  await splitIt();
  expect(lines()).toEqual([['Shopping', 80_000, ''], ['Food & Drink', 40_000, 'snacks']]);
  expect(mockStore.dirtyRows('transaction_splits').map((r) => r.id)).toEqual([ID]);

  const budget = { id: 'b', categoryName: 'Food & Drink', limitPaise: 100_000, year: NOW.getFullYear(), month: NOW.getMonth() + 1 };
  mockStore.upsertLocal('budgets', 'b', budgetToRow(budget), NOW);
  const ui = await show(<BudgetsScreen />);
  expect(ui.has('₹400 / ₹1,000')).toBe(true);
  await ui.unmount();
});

it('replaces the parts on edit and removes them again', async () => {
  await splitIt();
  let ui = await show(<SplitTransactionScreen />);
  expect(ui.has('Edit Split')).toBe(true);
  await ui.type('Amount for split 1', '700');
  await ui.press('Add Split');
  expect(ui.value('Amount for split 3')).toBe('100');
  await ui.press('Category for split 3');
  await ui.press('Food & Drink');
  await ui.press('Save Split');
  expect(lines()).toHaveLength(3);
  await ui.unmount();

  ui = await show(<SplitTransactionScreen />);
  await ui.press('Remove Split');
  expect(lines()).toEqual([]);
  expect(liveRows(mockStore.rows('transaction_splits'))).toEqual([]);
  await ui.unmount();
});

it('shows the parts in the details, warns when the amount changed, and deletes them with the transaction', async () => {
  await splitIt();
  let ui = await show(<ActivityScreen />);
  expect(ui.has('shopping, food & drink')).toBe(true);
  await ui.press('Big Bazaar');
  expect(ui.has('Food & Drink · snacks')).toBe(true);
  await ui.unmount();

  mockStore.upsertLocal('transactions', ID, transactionToRow({ ...bazaar, amountPaise: 90_000 }, ''), NOW);
  ui = await show(<ActivityScreen />);
  await ui.press('Big Bazaar');
  expect(ui.has('The split no longer adds up')).toBe(true);
  await ui.press('Delete Transaction');
  expect(lines()).toEqual([]);
  expect(liveRows(mockStore.rows('transaction_splits'))).toEqual([]);
  await ui.unmount();
});
