import { router, useLocalSearchParams } from 'expo-router';
import ActivityScreen from '@/app/(tabs)/activity';
import AddTransactionScreen from '@/app/add-transaction';
import { TransactionsProvider } from '@/data/transactions';
import type { Txn } from '@/domain/activity';
import { liveRows } from '@/sync/entities';
import { accountToRow, transactionToRow } from '@/sync/mapping';
import { createMemoryStore, type LocalStore } from '@/sync/store';
import { renderScreen } from '@/testing/render';
import { confirmAction, notify } from '@/ui/confirm';

// The first render loads the whole React Native tree, which can take several seconds.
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
// Icons load fonts through expo-asset, which Jest cannot resolve here. They are not under test.
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null, MaterialIcons: () => null }));
jest.mock('@/premium/usePremium', () => ({ usePremium: () => false }));
jest.mock('@/ui/confirm', () => ({ confirmAction: jest.fn(async () => true), notify: jest.fn() }));

const FOOD = '11111111-1111-4111-8111-111111111111';
const OUT = '22222222-2222-4222-8222-222222222222';
const IN = '33333333-3333-4333-8333-333333333333';
const BANK = '44444444-4444-4444-8444-444444444444';
const CASH = '55555555-5555-4555-8555-555555555555';
const WHEN = new Date(2026, 11, 9, 16, 5, 0);

const food: Txn = {
  id: FOOD, type: 'expense', amountPaise: 25050, category: 'Food & Drink', payee: 'Swiggy', accountId: BANK, tagId: 'self',
  occurredOn: WHEN, memo: 'lunch', sourceEmailId: 'mail-1', source: 'email', upiRef: '998877',
};

beforeEach(() => {
  jest.clearAllMocks();
  (useLocalSearchParams as jest.Mock).mockReturnValue({});
  mockStore = createMemoryStore();
  const put = (table: string, row: Record<string, unknown>) => mockStore.upsertLocal(table, String(row.id), row, WHEN);
  put('accounts', accountToRow({ id: BANK, name: 'HDFC Bank', type: 'bank', openingPaise: 100000 }));
  put('accounts', accountToRow({ id: CASH, name: 'Wallet', type: 'cash', openingPaise: 0 }));
  put('transactions', transactionToRow(food, 'HDFC Bank'));
  const move: Txn = { id: OUT, type: 'transfer_out', amountPaise: 7700, category: 'Transfer', payee: '', accountId: BANK, occurredOn: WHEN, transferRef: 'ref' };
  put('transactions', transactionToRow(move, 'HDFC Bank'));
  put('transactions', transactionToRow({ ...move, id: IN, type: 'transfer_in', accountId: CASH }, 'Wallet'));
});

const show = (screen: React.ReactElement) => renderScreen(<TransactionsProvider uid="u">{screen}</TransactionsProvider>);
const live = () => liveRows(mockStore.rows('transactions'));

it('opens a transaction from Activity and deletes it after a confirmation', async () => {
  const ui = await show(<ActivityScreen />);
  await ui.press('Swiggy');
  expect(ui.has('Transaction Details')).toBe(true);
  expect(ui.has('09 Dec 2026 at 4:05 PM')).toBe(true);
  expect(ui.has('lunch')).toBe(true);

  (confirmAction as jest.Mock).mockResolvedValueOnce(false);
  await ui.press('Delete Transaction');
  expect(live()).toHaveLength(3);

  await ui.press('Delete Transaction');
  expect(live().map((r) => r.id).sort()).toEqual([OUT, IN]);
  expect(ui.has('Transaction Details')).toBe(false);
});

it('shows both accounts of a transfer, offers no edit, and deletes both rows', async () => {
  const ui = await show(<ActivityScreen />);
  await ui.press('HDFC Bank → Wallet');
  expect(ui.has('TRANSFER')).toBe(true);
  expect(ui.has('Edit Transaction')).toBe(false);
  await ui.press('Delete Transaction');
  expect(live().map((r) => r.id)).toEqual([FOOD]);
});

it('corrects a category in place', async () => {
  const ui = await show(<ActivityScreen />);
  await ui.press('Swiggy');
  await ui.press('Change category');
  await ui.press('Groceries');
  expect(mockStore.get('transactions', FOOD)?.row).toMatchObject({ category_name: 'Groceries', category_id: 'Groceries', amount_paise: 25050 });
});

it('finds "Food & Drink" with the Food chip', async () => {
  const ui = await show(<ActivityScreen />);
  await ui.press('Food');
  expect(ui.has('Swiggy')).toBe(true);
  await ui.press('Travel');
  expect(ui.has('Swiggy')).toBe(false);
});

it('edits a transaction and keeps its time and where it was imported from', async () => {
  (useLocalSearchParams as jest.Mock).mockReturnValue({ id: FOOD });
  const ui = await show(<AddTransactionScreen />);
  expect(ui.has('Edit Transaction')).toBe(true);
  expect(ui.has('Quick add from text')).toBe(false);
  expect(ui.value('Amount in rupees')).toBe('250.50');
  await ui.type('Amount in rupees', '300');
  await ui.type('Payee', 'Zepto');
  await ui.press('Save');
  expect(live()).toHaveLength(3);
  expect(mockStore.get('transactions', FOOD)?.row).toMatchObject({
    amount_paise: 30000, payee: 'Zepto', category_name: 'Food & Drink', occurred_on: WHEN.toISOString(),
    source_email_id: 'mail-1', source: 'email', upi_ref: '998877', account_name: 'HDFC Bank',
  });
  expect(router.back).toHaveBeenCalled();
});

it('says so when the transaction to edit is gone', async () => {
  (useLocalSearchParams as jest.Mock).mockReturnValue({ id: 'missing' });
  const ui = await show(<AddTransactionScreen />);
  expect(ui.has('This transaction is no longer here.')).toBe(true);
});

it('picks a category from the payee, and adds the bank a pasted message names', async () => {
  const ui = await show(<AddTransactionScreen />);
  await ui.type('Payee', 'Swiggy');
  expect(ui.has('Food & Drink')).toBe(true);
  await ui.type('Bank message to read', 'Rs.250 debited from your ICICI Bank A/c XX7169 towards SWIGGY');
  await ui.press('Auto-fill');
  expect(ui.has('added ICICI Bank to your accounts')).toBe(true);
  expect(liveRows(mockStore.rows('accounts')).map((r) => r.name)).toContain('ICICI Bank XX7169');
  await ui.press('Save');
  const saved = live().find((r) => r.amount_paise === 25000);
  expect(saved).toMatchObject({ account_name: 'ICICI Bank XX7169', category_name: 'Food & Drink' });
});

it('saves a transfer that overdraws the account, with a warning', async () => {
  const ui = await show(<AddTransactionScreen />);
  await ui.press('Transfer');
  await ui.type('Amount in rupees', '5000');
  await ui.press('ToSelect');
  await ui.press('Wallet');
  await ui.press('Save');
  expect(live()).toHaveLength(5);
  expect(notify).toHaveBeenCalledWith('Insufficient balance in HDFC Bank', expect.any(String));
});
