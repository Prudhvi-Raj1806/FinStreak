import { act } from 'react';
import ImportEmailScreen from '@/app/import-email';
import { readBankTransactions, type ReadOptions } from '@/import/gmail/read';
import type { ParsedTransaction } from '@/import/types';
import { renderScreen } from '@/testing/render';

jest.mock('@/import/gmail/auth', () => ({
  gmailConfigured: () => true,
  gmailAccessToken: () => 'token',
  connectGmail: jest.fn(),
  disconnectGmail: jest.fn(),
}));
jest.mock('@/import/gmail/read', () => ({
  ...jest.requireActual('@/import/gmail/read'),
  readBankTransactions: jest.fn(),
}));
jest.mock('@/data/transactions', () => ({
  useLedger: () => ({ txns: [{ sourceEmailId: 'old', amountPaise: 1, occurredOn: new Date(), type: 'expense', payee: 'x' }], accounts: [], importParsed: jest.fn() }),
}));
jest.mock('expo-keep-awake', () => ({ activateKeepAwakeAsync: jest.fn(async () => undefined), deactivateKeepAwake: jest.fn(async () => undefined) }));
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('expo-router', () => ({ router: { back: jest.fn(), replace: jest.fn(), canGoBack: () => true } }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null, MaterialIcons: () => null }));

const TX: ParsedTransaction = {
  amount: 250, type: 'expense', merchant: 'Shop', date: new Date(2026, 4, 26), accountNumber: null,
  availableBalance: null, bankName: 'HDFC Bank', emailId: 'm1',
};

it('shows how far a long read is, and lets the user stop and review what was found', async () => {
  jest.useFakeTimers({ now: new Date(2026, 11, 29), doNotFake: ['setImmediate', 'queueMicrotask', 'nextTick'] });
  let options: ReadOptions = {};
  let finish: (v: { transactions: ParsedTransaction[]; complete: boolean }) => void = () => undefined;
  (readBankTransactions as jest.Mock).mockImplementation((_token, _day, o: ReadOptions) => {
    options = o;
    return new Promise((resolve) => (finish = resolve));
  });

  const ui = await renderScreen(<ImportEmailScreen />);
  await ui.press('Read bank emails');
  expect(options.saved).toEqual(new Set(['old']));
  await act(async () => options.onProgress!(120, 640));
  expect(ui.has('Read 120 of 640 bank emails')).toBe(true);
  expect(ui.has('About 6 minutes left')).toBe(true);

  expect(options.stopped!()).toBe(false);
  await ui.press('Stop and review');
  expect(options.stopped!()).toBe(true);
  await act(async () => finish({ transactions: [TX], complete: false }));
  expect(ui.has('1 transactions found')).toBe(true);
  expect(ui.has('Stopped after 120 of 640 emails')).toBe(true);
  expect(ui.has('Financial year from 1 Apr 2026')).toBe(true);
  jest.useRealTimers();
});
