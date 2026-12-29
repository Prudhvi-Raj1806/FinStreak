import AsyncStorage from '@react-native-async-storage/async-storage';
import { act } from 'react';
import SavingsScreen from '@/app/savings';
import StreakScreen from '@/app/streak';
import { forgetUserSettings } from '@/data/userSetting';
import { renderScreen } from '@/testing/render';

let mockUid = 'u';
jest.mock('@/auth/session', () => ({ useSession: () => ({ uid: mockUid }) }));
jest.mock('@/data/transactions', () => ({
  useLedger: () => ({
    txns: [], goals: [], savingsRules: [], sweeps: [], streak: { ...jest.requireActual('@/domain/streak').EMPTY_STREAK, totalDays: 40 }, saveStreak: jest.fn(),
  }),
}));
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('expo-router', () => ({ router: { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: () => true } }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null, MaterialIcons: () => null }));
jest.mock('@/ui/confirm', () => ({ confirmAction: jest.fn(async () => true), notify: jest.fn() }));

const settle = () => act(async () => undefined);

beforeEach(async () => {
  mockUid = 'u';
  forgetUserSettings();
  await AsyncStorage.clear();
});

it('joins the 52-week challenge, marks a week saved, undoes it, and remembers it', async () => {
  let ui = await renderScreen(<SavingsScreen />);
  await settle();
  await ui.press('Join 52-Week Challenge');
  expect(ui.has('Week 1 of 52 · ₹0 saved')).toBe(true);
  await ui.press('I saved ₹40 for week 1');
  expect(ui.has('Week 1 of 52 · ₹40 saved')).toBe(true);
  expect(ui.has('Up to date. Next week is ₹80.')).toBe(true);
  await ui.unmount();

  forgetUserSettings();
  ui = await renderScreen(<SavingsScreen />);
  await settle();
  expect(ui.has('Week 1 of 52 · ₹40 saved')).toBe(true);
  await ui.press('Undo week 1');
  expect(ui.has('Week 1 of 52 · ₹0 saved')).toBe(true);
  await ui.press('Leave 52-Week Challenge');
  expect(ui.has('Week 1 of 52')).toBe(false);
  await ui.unmount();
});

it('keeps one person’s challenges away from the next person on the same phone', async () => {
  let ui = await renderScreen(<SavingsScreen />);
  await settle();
  await ui.press('Join No-Spend Days');
  expect(ui.has('0 of 10 days · 30 days left')).toBe(true);
  await ui.unmount();

  mockUid = 'someone-else';
  ui = await renderScreen(<SavingsScreen />);
  await settle();
  expect(ui.has('0 of 10 days')).toBe(false);
  await ui.unmount();
});

it('measures the streak against the chosen target', async () => {
  const ui = await renderScreen(<StreakScreen />);
  await settle();
  expect(ui.has('/250 Days')).toBe(true);
  expect(ui.has('210 days to go!')).toBe(true);
  await ui.press('Target 250 days');
  await ui.press('50 days');
  expect(ui.has('/50 Days')).toBe(true);
  expect(ui.has('80%')).toBe(true);
  expect(ui.has('10 days to go!')).toBe(true);
  await ui.unmount();
});
