import { act, useEffect } from 'react';
import { Text } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { clearReceiptFiles, keepReceipt, removeReceipt } from '@/files/receipts';
import { renderScreen } from '@/testing/render';
import { clearReceipts, useReceipt } from '../receipts';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('@/files/receipts', () => ({
  keepReceipt: jest.fn(async (_picked: unknown, _owner: string, name: string) => `file:///receipts/${name}`),
  removeReceipt: jest.fn(),
  clearReceiptFiles: jest.fn(async () => undefined),
}));

let mockUid = 'receipt-a';
jest.mock('@/auth/session', () => ({ useSession: () => ({ uid: mockUid }) }));

let latest: ReturnType<typeof useReceipt> | undefined;
function Probe({ id, onRender }: { id: string; onRender: (value: ReturnType<typeof useReceipt>) => void }) {
  const value = useReceipt(id);
  useEffect(() => {
    onRender(value);
  });
  return <Text>{value.uri ?? 'no photo'}</Text>;
}

async function mount(uid: string, id = 't1') {
  mockUid = uid;
  const screen = await renderScreen(<Probe id={id} onRender={(value) => {
          latest = value;
        }} />);
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
  return screen;
}

beforeEach(() => jest.clearAllMocks());

it('shows the photo kept for this transaction, and none for others', async () => {
  await AsyncStorage.setItem('finstreak:receipts:receipt-a', JSON.stringify({ t1: 'file:///receipts/old.jpg' }));
  const screen = await mount('receipt-a');
  expect(screen.has('file:///receipts/old.jpg')).toBe(true);
  expect(latest?.loaded).toBe(true);
  const other = await mount('receipt-a', 't2');
  expect(other.has('no photo')).toBe(true);
});

it('keeps a new photo, and removes the one it replaces', async () => {
  await mount('receipt-b');
  await act(async () => {
    await latest?.attach({ uri: 'file:///picked.jpg' });
  });
  const first = latest?.uri ?? '';
  expect(first).toMatch(/^file:\/\/\/receipts\/t1-\d+\.jpg$/);
  expect(keepReceipt).toHaveBeenCalledWith({ uri: 'file:///picked.jpg' }, 'receipt-b', expect.stringMatching(/^t1-\d+\.jpg$/));
  expect(JSON.parse((await AsyncStorage.getItem('finstreak:receipts:receipt-b')) ?? '{}')).toEqual({ t1: first });

  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 2));
    await latest?.attach({ uri: 'file:///second.jpg' });
  });
  expect(removeReceipt).toHaveBeenCalledWith(first);
  expect(latest?.uri).not.toBe(first);
});

it('removes a photo from the store and from the phone', async () => {
  await AsyncStorage.setItem('finstreak:receipts:receipt-c', JSON.stringify({ t1: 'file:///receipts/gone.jpg', t9: 'file:///receipts/keep.jpg' }));
  await mount('receipt-c');
  act(() => latest?.remove());
  expect(removeReceipt).toHaveBeenCalledWith('file:///receipts/gone.jpg');
  expect(latest?.uri).toBeNull();
  expect(JSON.parse((await AsyncStorage.getItem('finstreak:receipts:receipt-c')) ?? '{}')).toEqual({ t9: 'file:///receipts/keep.jpg' });
});

it('clears every photo and the saved list for a user', async () => {
  await AsyncStorage.setItem('finstreak:receipts:receipt-d', JSON.stringify({ t1: 'file:///receipts/a.jpg' }));
  await mount('receipt-d');
  await act(async () => {
    await clearReceipts('receipt-d');
  });
  expect(clearReceiptFiles).toHaveBeenCalledWith('receipt-d');
  expect(latest?.uri).toBeNull();
  expect(await AsyncStorage.getItem('finstreak:receipts:receipt-d')).toBeNull();
});
