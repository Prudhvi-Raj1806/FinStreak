import ImportSmsScreen from '@/app/import-sms';
import { TransactionsProvider } from '@/data/transactions';
import { liveRows } from '@/sync/entities';
import { createMemoryStore, type LocalStore } from '@/sync/store';
import { renderScreen } from '@/testing/render';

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
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('expo-router', () => ({ router: { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: () => true } }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null, MaterialIcons: () => null }));
jest.mock('@/import/parsers/sms', () => ({
  isBankSms: () => true,
  parseSms: ({ smsId }: { smsId: string }) => ({
    amount: 250, type: 'expense', merchant: 'Shop', date: new Date(), accountNumber: 'XX1234', availableBalance: null, bankName: 'HDFC Bank', emailId: smsId,
  }),
}));

async function readOne() {
  mockStore = createMemoryStore();
  const ui = await renderScreen(
    <TransactionsProvider uid="u">
      <ImportSmsScreen />
    </TransactionsProvider>,
  );
  await ui.type('SMS text', 'Rs 250 debited');
  await ui.press('Read messages');
  await ui.press('Import 1 transactions');
  return ui;
}
jest.setTimeout(20000);

const saved = () => ({ accounts: liveRows(mockStore.rows('accounts')), transactions: liveRows(mockStore.rows('transactions')) });

it('asks before adding an account found in an import, and links the payment to it', async () => {
  const ui = await readOne();
  expect(ui.has('New Accounts Detected!')).toBe(true);
  expect(ui.has('HDFC Bank XX1234')).toBe(true);
  expect(saved().transactions).toHaveLength(0);
  await ui.press('Add account');
  expect(saved().accounts).toHaveLength(1);
  expect(saved().transactions[0].account_id).toBe(saved().accounts[0].id);
  await ui.unmount();
});

it('imports without an account when the user skips', async () => {
  const ui = await readOne();
  await ui.press('Skip');
  expect(saved().accounts).toHaveLength(0);
  expect(saved().transactions).toHaveLength(1);
  expect(saved().transactions[0].account_id ?? null).toBeNull();
  expect(ui.has('Saved 1 transactions.')).toBe(true);
  await ui.unmount();
});

it('saves nothing when the question is closed', async () => {
  const ui = await readOne();
  const before = ui.has('Import 1 transactions');
  await ui.press('Close');
  expect(before).toBe(true);
  expect(saved().transactions).toHaveLength(0);
  await ui.unmount();
});
