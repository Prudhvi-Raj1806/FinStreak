import { act, useEffect } from 'react';
import { Text } from 'react-native';
import { router } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as LocalAuthentication from 'expo-local-authentication';
import SettingsScreen from '@/app/settings';
import { PinLockProvider, usePinLock, type PinLockApi } from '@/auth/PinLock';
import { renderScreen } from '@/testing/render';
import { AddFab } from '@/ui/AddFab';
import { confirmAction, notify } from '@/ui/confirm';

jest.setTimeout(30000);

const mockSignOut = jest.fn(async () => undefined);
jest.mock('@/auth/session', () => ({
  useSession: () => ({ status: 'signedIn', isGuest: false, uid: 'u1', email: 'a@b.co', displayName: 'Asha', signOut: mockSignOut }),
}));
jest.mock('@/data/reset', () => ({ useResetLedger: () => jest.fn() }));
jest.mock('@/sync/SyncProvider', () => ({ SYNC_SPECS: [], apiBaseUrl: () => null, useSyncApi: () => ({ state: 'off', lastSyncedAt: null, error: null, persistent: true }) }));
jest.mock('@/premium/usePremium', () => ({ usePremium: () => false }));
jest.mock('@/premium/PremiumCard', () => ({ PremiumCard: () => null }));
jest.mock('@/reminders/reminder', () => ({ askToNotify: jest.fn(async () => false) }));
jest.mock('@/ui/confirm', () => ({ confirmAction: jest.fn(async () => false), notify: jest.fn() }));
jest.mock('expo-router', () => ({ router: { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: () => true } }));
jest.mock('expo-crypto', () => ({
  CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
  digestStringAsync: async (_: string, text: string) => `hash:${text}`,
  getRandomBytes: (n: number) => new Uint8Array(n),
}));
jest.mock('expo-local-authentication', () => ({
  SecurityLevel: { BIOMETRIC_STRONG: 3 },
  getEnrolledLevelAsync: jest.fn(async () => 3),
  authenticateAsync: jest.fn(async () => ({ success: true })),
}));
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null, MaterialIcons: () => null }));

let pin: PinLockApi;
function Inside() {
  const api = usePinLock();
  useEffect(() => {
    pin = api;
  }, [api]);
  return <Text>Unlocked app</Text>;
}
const authenticate = LocalAuthentication.authenticateAsync as jest.Mock;

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
});

it('opens each import, and asks before signing out', async () => {
  const ui = await renderScreen(<SettingsScreen />);
  await ui.press('SMS Parsing');
  await ui.press('Email Parsing');
  await ui.press('PDF Statement');
  expect((router.push as jest.Mock).mock.calls.flat()).toEqual(['/import-sms', '/import-email', '/import-statement']);

  await ui.press('Sign out');
  expect(mockSignOut).not.toHaveBeenCalled();
  (confirmAction as jest.Mock).mockResolvedValueOnce(true);
  await ui.press('Sign out');
  expect(mockSignOut).toHaveBeenCalledTimes(1);
});

it('hides the add button when Manual Entry is off, and saves the alert frequency', async () => {
  const ui = await renderScreen(
    <>
      <SettingsScreen />
      <AddFab />
    </>,
  );
  await ui.press('Add transaction');
  await ui.toggle('Manual Entry', false);
  await expect(ui.press('Add transaction')).rejects.toThrow('Nothing to press');
  await ui.press('AI Alert Frequency: Real-time');
  await ui.press('Weekly');
  expect(ui.has('AI Alert Frequency: Weekly')).toBe(true);
  expect(await AsyncStorage.getItem('finstreak:pref:manualEntry')).toBe('false');
});

it('says when the phone blocks notifications', async () => {
  const ui = await renderScreen(<SettingsScreen />);
  await ui.toggle('Push Notifications', true);
  expect(notify).toHaveBeenCalledWith('Notifications are blocked', expect.any(String));
});

it('unlocks with biometrics only after they are turned on, and falls back to the PIN', async () => {
  const first = await renderScreen(<PinLockProvider uid="u1"><Inside /></PinLockProvider>);
  expect(await pin.setBiometric(true)).toMatch(/Set a PIN first/);
  await act(async () => void (await pin.setPin('1234')));
  await first.unmount();

  // A PIN alone never asks for biometrics.
  const second = await renderScreen(<PinLockProvider uid="u1"><Inside /></PinLockProvider>);
  expect(second.has('Enter your PIN')).toBe(true);
  expect(second.has('Use fingerprint or face')).toBe(false);
  expect(authenticate).not.toHaveBeenCalled();
  for (const d of ['1', '2', '3', '4']) await second.press(d);
  expect(second.has('Unlocked app')).toBe(true);
  await act(async () => expect(await pin.setBiometric(true)).toBeNull());
  await second.unmount();

  // A failed scan leaves the lock on.
  authenticate.mockResolvedValue({ success: false, error: 'user_cancel' });
  const third = await renderScreen(<PinLockProvider uid="u1"><Inside /></PinLockProvider>);
  expect(third.has('Enter your PIN')).toBe(true);
  authenticate.mockResolvedValue({ success: true });
  await third.press('Use fingerprint or face');
  expect(third.has('Unlocked app')).toBe(true);

  // Turning the PIN off turns biometrics off too.
  await act(async () => expect(await pin.removePin('1234')).toBe(true));
  expect(pin.biometric).toBe(false);
  expect(await AsyncStorage.getItem('finstreak:biometric:u1')).toBeNull();
});
