import ReportsScreen from '@/app/reports';
import type { Txn } from '@/domain/activity';
import { sharePdf, shareTextFile } from '@/files/share-file';
import { renderScreen } from '@/testing/render';

const now = new Date();
let mockSpend: Txn[] = [];
jest.mock('@/data/transactions', () => ({ useLedger: () => ({ spend: mockSpend }) }));
jest.mock('@/files/share-file', () => ({ sharePdf: jest.fn(async () => undefined), shareTextFile: jest.fn(async () => undefined) }));
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('expo-router', () => ({ router: { back: jest.fn(), replace: jest.fn(), canGoBack: () => true } }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null, MaterialIcons: () => null }));

beforeEach(() => {
  jest.clearAllMocks();
  mockSpend = [{ id: '1', type: 'expense', amountPaise: 45_000, category: 'Food', payee: 'Cafe', accountId: null, occurredOn: now }];
});

it('exports the chosen period as a PDF and a CSV', async () => {
  const ui = await renderScreen(<ReportsScreen />);
  await ui.press('Export PDF');
  expect(sharePdf).toHaveBeenCalledWith(expect.stringMatching(/^finstreak-report-[\d-]+-to-[\d-]+\.pdf$/), expect.stringContaining('₹450.00'));
  await ui.press('This week');
  await ui.press('Export CSV');
  expect(shareTextFile).toHaveBeenCalledWith(expect.stringMatching(/\.csv$/), expect.stringContaining('Expense,Food,Cafe,450.00'), 'text/csv');
  await ui.unmount();
});

it('says so when an export fails, and can be tried again', async () => {
  (sharePdf as jest.Mock).mockRejectedValueOnce(new Error('no space'));
  const ui = await renderScreen(<ReportsScreen />);
  await ui.press('Export PDF');
  expect(ui.has('Export failed. Try again.')).toBe(true);
  await ui.press('Export PDF');
  expect(ui.has('Export failed')).toBe(false);
  await ui.unmount();
});

it('offers dates for a custom period and nothing to export when it is empty', async () => {
  mockSpend = [];
  const ui = await renderScreen(<ReportsScreen />);
  await ui.press('Custom');
  await ui.press('From date');
  expect(ui.has(String(now.getFullYear()))).toBe(true);
  expect(ui.has('No activity to report.')).toBe(true);
  expect(ui.has('Export PDF')).toBe(false);
  await ui.unmount();
});
