import { act } from 'react';
import * as Notifications from 'expo-notifications';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { setPreference } from '@/data/preferences';
import { renderScreen } from '@/testing/render';
import { nextReminder } from '../nextReminder';
import { useDailyReminder } from '../useDailyReminder';

jest.setTimeout(30000);

let mockLastReconciled: string | null = null;
jest.mock('@/data/streak', () => {
  const React = jest.requireActual<typeof import('react')>('react');
  return {
    useStreak: () => {
      const last = mockLastReconciled;
      return { streak: React.useMemo(() => ({ currentStreak: 3, longestStreak: 3, lastReconciled: last, recoveryMonth: null }), [last]) };
    },
  };
});
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('expo-notifications', () => ({
  AndroidImportance: { HIGH: 6 },
  SchedulableTriggerInputTypes: { DATE: 'date' },
  setNotificationHandler: jest.fn(),
  setNotificationChannelAsync: jest.fn(async () => null),
  getPermissionsAsync: jest.fn(async () => ({ granted: false, canAskAgain: true })),
  requestPermissionsAsync: jest.fn(async () => ({ granted: true })),
  cancelScheduledNotificationAsync: jest.fn(async () => undefined),
  scheduleNotificationAsync: jest.fn(async () => 'id'),
}));

const schedule = Notifications.scheduleNotificationAsync as jest.Mock;
const lastDate = () => schedule.mock.calls.at(-1)?.[0].trigger.date as Date;

function Home() {
  useDailyReminder();
  return null;
}

describe('nextReminder', () => {
  it('is 9 PM today while today is not reconciled', () => {
    expect(nextReminder(new Date(2026, 11, 29, 8), false)).toEqual(new Date(2026, 11, 29, 21));
  });
  it('is 9 PM tomorrow once reconciled or after 9 PM, also over a year end', () => {
    expect(nextReminder(new Date(2026, 11, 29, 8), true)).toEqual(new Date(2026, 11, 30, 21));
    expect(nextReminder(new Date(2026, 11, 29, 21), false)).toEqual(new Date(2026, 11, 30, 21));
    expect(nextReminder(new Date(2026, 11, 31, 22), false)).toEqual(new Date(2027, 0, 1, 21));
  });
});

describe('useDailyReminder', () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    await AsyncStorage.clear();
    mockLastReconciled = null;
  });

  it('asks once, schedules, skips a reconciled day, and stops when turned off', async () => {
    const ui = await renderScreen(<Home />);
    expect(Notifications.requestPermissionsAsync).toHaveBeenCalledTimes(1);
    expect(schedule.mock.calls.at(-1)?.[0]).toMatchObject({ identifier: 'reconcile-reminder', content: { title: '🔥 Keep your streak alive!' } });
    expect(lastDate().getHours()).toBe(21);
    await ui.unmount();

    mockLastReconciled = new Date().toISOString();
    await renderScreen(<Home />);
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    expect(lastDate().getDate()).toBe(tomorrow.getDate());
    expect(Notifications.requestPermissionsAsync).toHaveBeenCalledTimes(1);

    const before = schedule.mock.calls.length;
    await act(async () => setPreference('pushNotifs', 'false'));
    expect(schedule).toHaveBeenCalledTimes(before);
    expect(Notifications.cancelScheduledNotificationAsync).toHaveBeenLastCalledWith('reconcile-reminder');
  });
});
