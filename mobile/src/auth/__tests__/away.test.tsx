import { act, useState } from 'react';
import { AppState, Pressable, Text, type AppStateStatus } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { PinLockProvider, usePinLock } from '@/auth/PinLock';
import { MAX_AWAY_MS, forSystemScreen } from '@/auth/away';
import { renderScreen } from '@/testing/render';

jest.mock('expo-crypto', () => ({
  CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
  digestStringAsync: async (_: string, text: string) => `hash:${text}`,
  getRandomBytes: (n: number) => new Uint8Array(n),
}));
jest.mock('expo-local-authentication', () => ({
  SecurityLevel: { BIOMETRIC_STRONG: 3 },
  getEnrolledLevelAsync: jest.fn(async () => 0),
  authenticateAsync: jest.fn(async () => ({ success: false })),
}));
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null, MaterialIcons: () => null }));

let listeners: ((s: AppStateStatus) => void)[] = [];
let finish: (file: string) => void = () => undefined;
let clock = 1_800_000_000_000;

const go = (state: AppStateStatus) => act(async () => [...listeners].forEach((l) => l(state)));

/** Stands in for the PDF import: it opens the system's picker and shows what comes back. */
function Import() {
  const pin = usePinLock();
  const [file, setFile] = useState('no file');
  const pick = async () => setFile(await forSystemScreen(() => new Promise<string>((resolve) => (finish = resolve))));
  return (
    <>
      <Pressable accessibilityLabel="Set PIN" onPress={() => void pin.setPin('4826')} />
      <Pressable accessibilityLabel="Pick" onPress={() => void pick()} />
      <Text>{`Import: ${file}`}</Text>
    </>
  );
}

beforeEach(async () => {
  await AsyncStorage.clear();
  listeners = [];
  jest.spyOn(Date, 'now').mockImplementation(() => clock);
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_, listener) => {
    listeners.push(listener as (s: AppStateStatus) => void);
    return { remove: () => (listeners = listeners.filter((l) => l !== listener)) } as never;
  });
});
afterEach(() => jest.restoreAllMocks());

async function start() {
  const ui = await renderScreen(
    <PinLockProvider uid="u1">
      <Import />
    </PinLockProvider>,
  );
  await ui.press('Set PIN');
  return ui;
}

it('keeps the screen while a picker the app opened is in front, so the file is not lost', async () => {
  const ui = await start();
  await ui.press('Pick');
  await go('background');
  clock += 30_000;
  await act(async () => finish('statement.pdf'));
  await go('active');
  expect(ui.has('Import: statement.pdf')).toBe(true);
});

it('still locks when the user leaves the app any other way, also after a picker has closed', async () => {
  const ui = await start();
  await ui.press('Pick');
  await go('background');
  await act(async () => finish('statement.pdf'));
  await go('active');
  await go('background');
  expect(ui.has('Import:')).toBe(false);
  expect(ui.has('Enter your PIN')).toBe(true);
});

it('locks on return when the picker was left open too long', async () => {
  const ui = await start();
  await ui.press('Pick');
  await go('background');
  clock += MAX_AWAY_MS + 1;
  await go('active');
  expect(ui.has('Enter your PIN')).toBe(true);
});
