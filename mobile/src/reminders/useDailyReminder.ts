import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { usePreference, usePreferencesLoaded } from '@/data/preferences';
import { useStreak } from '@/data/streak';
import { hasReconciledToday } from '@/domain/streak';
import { nextReminder } from './nextReminder';
import { askToNotify, cancelReminder, scheduleReminder } from './reminder';

const ASKED_KEY = 'finstreak:asked-to-notify';

/**
 * Keeps the 9 PM reminder set for the right day: when Home opens, when the app
 * comes back to the front, and after a reconcile. The first time, it asks
 * whether the app may show notifications. Later it is only asked from Settings.
 */
export function useDailyReminder(): void {
  const { streak } = useStreak();
  const loaded = usePreferencesLoaded();
  const on = usePreference('pushNotifs') === 'true';

  useEffect(() => {
    if (Platform.OS === 'web' || !loaded || !on) return;
    void (async () => {
      if ((await AsyncStorage.getItem(ASKED_KEY)) !== null) return;
      await AsyncStorage.setItem(ASKED_KEY, 'true');
      await askToNotify();
    })().catch(() => undefined);
  }, [loaded, on]);

  useEffect(() => {
    if (Platform.OS === 'web' || !loaded) return;
    // A reminder is a help, not a duty: a failure to set one must not disturb the app.
    const update = () => {
      const now = new Date();
      const change = on ? scheduleReminder(nextReminder(now, hasReconciledToday(streak, now))) : cancelReminder();
      void change.catch(() => undefined);
    };
    update();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') update();
    });
    return () => sub.remove();
  }, [loaded, on, streak]);
}
