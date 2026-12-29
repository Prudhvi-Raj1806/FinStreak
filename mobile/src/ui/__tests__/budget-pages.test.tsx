import { router, useLocalSearchParams } from 'expo-router';
import BudgetAlertScreen from '@/app/budget-alert';
import BudgetCategoryScreen from '@/app/budget-category';
import BudgetsScreen from '@/app/budgets';
import { TransactionsProvider } from '@/data/transactions';
import { budgetToRow, liveRows } from '@/sync/entities';
import { transactionToRow } from '@/sync/mapping';
import { createMemoryStore, type LocalStore } from '@/sync/store';
import { renderScreen } from '@/testing/render';

jest.setTimeout(30000);

let mockStore: LocalStore;
let mockPremium = false;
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
  useLocalSearchParams: jest.fn(() => ({ id: 'b' })),
}));
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null, MaterialIcons: () => null }));
jest.mock('@/premium/usePremium', () => ({ usePremium: () => mockPremium }));
jest.mock('@/ui/confirm', () => ({ confirmAction: jest.fn(async () => true), notify: jest.fn() }));

const NOW = new Date();
const show = (screen: React.ReactElement) => renderScreen(<TransactionsProvider uid="u">{screen}</TransactionsProvider>);

beforeEach(() => {
  jest.clearAllMocks();
  mockPremium = false;
  mockStore = createMemoryStore();
  const budget = { id: 'b', categoryName: 'Food & Drink', limitPaise: 100_000, year: NOW.getFullYear(), month: NOW.getMonth() + 1 };
  mockStore.upsertLocal('budgets', 'b', budgetToRow(budget), NOW);
});

function spend(amountPaise: number) {
  const row = transactionToRow(
    { id: 't', type: 'expense', amountPaise, category: 'Food & Drink', payee: 'Swiggy', accountId: null, occurredOn: NOW }, '');
  mockStore.upsertLocal('transactions', 't', row, NOW);
}

it('opens a budget from the list', async () => {
  const ui = await show(<BudgetsScreen />);
  await ui.press('Food & Drink');
  expect(router.push).toHaveBeenCalledWith({ pathname: '/budget-category', params: { id: 'b' } });
  await ui.unmount();
});

it('shows an empty budget without an alert, then its payments and the alert once it is over', async () => {
  let ui = await show(<BudgetCategoryScreen />);
  expect(ui.has('No transactions in this category yet.')).toBe(true);
  expect(ui.has('Bring this back on track')).toBe(false);
  await ui.unmount();

  spend(125_000);
  ui = await show(<BudgetCategoryScreen />);
  expect(ui.has('Swiggy')).toBe(true);
  expect(ui.has('Budget used 125%')).toBe(true);
  expect(ui.has('Over by ₹250')).toBe(true);
  await ui.press('Bring this back on track');
  expect(router.push).toHaveBeenCalledWith({ pathname: '/budget-alert', params: { id: 'b' } });
  await ui.unmount();
});

it('edits the limit and deletes the budget', async () => {
  const ui = await show(<BudgetCategoryScreen />);
  await ui.press('Edit budget');
  await ui.type('Monthly limit in rupees', '2000');
  await ui.press('Update Budget');
  expect(ui.has('₹2,000')).toBe(true);
  await ui.press('Edit budget');
  await ui.press('Delete Budget');
  expect(liveRows(mockStore.rows('budgets'))).toEqual([]);
  expect(router.back).toHaveBeenCalled();
  await ui.unmount();
});

it('explains the alert and asks Fin only for premium users', async () => {
  spend(125_000);
  let ui = await show(<BudgetAlertScreen />);
  expect(ui.has('Food & Drink is over budget')).toBe(true);
  expect(ui.has('EVIDENCE')).toBe(true);
  await ui.press('Ask Fin for a plan');
  expect(router.push).toHaveBeenLastCalledWith('/premium');
  await ui.unmount();

  mockPremium = true;
  ui = await show(<BudgetAlertScreen />);
  await ui.press('Ask Fin for a plan');
  expect(router.push).toHaveBeenLastCalledWith({ pathname: '/ai-chat', params: { q: expect.stringContaining('₹250 over its ₹1,000 limit') } });
  await ui.unmount();
});

it('says so when the budget no longer exists', async () => {
  (useLocalSearchParams as jest.Mock).mockReturnValueOnce({ id: 'gone' });
  const ui = await show(<BudgetAlertScreen />);
  expect(ui.has('This budget was removed.')).toBe(true);
  await ui.unmount();
});
