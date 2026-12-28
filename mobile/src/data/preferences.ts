import { useSyncExternalStore } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

/** The Settings choices kept on this device, with the Flutter app's defaults. */
const DEFAULTS = {
  /** Shows the add buttons for entering a transaction by hand. */
  manualEntry: 'true',
  /** The 9 PM reminder to reconcile. */
  pushNotifs: 'true',
  /** Saved for when WhatsApp messages exist. Nothing is sent yet. */
  whatsapp: 'false',
  /** Saved for when AI alerts are sent. Nothing is sent yet. */
  alertFreq: 'Real-time',
};
export type PreferenceKey = keyof typeof DEFAULTS;

export const ALERT_FREQUENCIES = ['Real-time', 'Daily', 'Weekly'];

const storageKey = (key: PreferenceKey) => `finstreak:pref:${key}`;

let values: Record<PreferenceKey, string> = { ...DEFAULTS };
let loaded = false;
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();

function publish(next: Record<PreferenceKey, string>) {
  values = next;
  for (const listener of listeners) listener();
}

/** Reads the saved choices once. A choice made while they load is kept. */
export function loadPreferences(): Promise<void> {
  loading ??= AsyncStorage.multiGet((Object.keys(DEFAULTS) as PreferenceKey[]).map(storageKey))
    .catch(() => [] as readonly (readonly [string, string | null])[])
    .then((pairs) => {
      const next = { ...values };
      for (const key of Object.keys(DEFAULTS) as PreferenceKey[]) {
        const saved = pairs.find(([k]) => k === storageKey(key))?.[1];
        if (saved != null && values[key] === DEFAULTS[key]) next[key] = saved;
      }
      loaded = true;
      publish(next);
    });
  return loading;
}

export function setPreference(key: PreferenceKey, value: string): void {
  publish({ ...values, [key]: value });
  void AsyncStorage.setItem(storageKey(key), value).catch(() => undefined);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  void loadPreferences();
  return () => listeners.delete(listener);
}

/** One saved choice, kept up to date on every screen that reads it. */
export function usePreference(key: PreferenceKey): string {
  return useSyncExternalStore(subscribe, () => values[key], () => DEFAULTS[key]);
}

/** False until the saved choices have been read. */
export function usePreferencesLoaded(): boolean {
  return useSyncExternalStore(subscribe, () => loaded, () => false);
}
