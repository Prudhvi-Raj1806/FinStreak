import { useCallback, useEffect, useSyncExternalStore } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSession } from '@/auth/session';

/**
 * A choice kept for one user on this device. The server has no place for these,
 * so they do not follow the user to another phone.
 */
export type UserSettingName = 'streak-target' | 'challenges';

const values = new Map<string, string | null>();
const listeners = new Set<() => void>();

function publish(key: string, value: string | null) {
  values.set(key, value);
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Forgets what was read, as a restart of the app would. For tests. */
export function forgetUserSettings(): void {
  values.clear();
}

/**
 * The saved text, null when there is none, and a way to change it. Every screen
 * that shows it changes together. Wait for `loaded` before saving something that
 * is built from the old value, or the old value is lost.
 */
export function useUserSetting(name: UserSettingName): { value: string | null; loaded: boolean; save: (value: string) => void } {
  const { uid } = useSession();
  const key = `finstreak:${name}:${uid ?? 'signed-out'}`;
  const stored = useSyncExternalStore(subscribe, () => values.get(key), () => undefined);

  useEffect(() => {
    if (values.has(key)) return;
    AsyncStorage.getItem(key)
      .catch(() => null)
      .then((value) => {
        if (!values.has(key)) publish(key, value);
      });
  }, [key]);

  const save = useCallback(
    (value: string) => {
      publish(key, value);
      void AsyncStorage.setItem(key, value).catch(() => undefined);
    },
    [key],
  );

  return { value: stored ?? null, loaded: stored !== undefined, save };
}
