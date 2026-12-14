import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { AppState, StyleSheet, Text, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import { makePinRecord, pinMatches, type Digest, type PinRecord } from '@/auth/pin';
import { PinPad } from '@/ui/PinPad';
import { colors, makeStyles } from '@/ui/theme';

/** The device's own PIN lock. The record is stored per user on this device. */
export interface PinLockApi {
  /** A PIN is set for this user on this device. */
  hasPin: boolean;
  /** The app is covered by the lock screen right now. */
  locked: boolean;
  /** Sets a new PIN. Returns false if one is already set. */
  setPin: (pin: string) => Promise<boolean>;
  /** Checks the current PIN without unlocking. */
  verifyPin: (pin: string) => Promise<boolean>;
  /** Replaces the PIN after checking the current one. */
  changePin: (current: string, next: string) => Promise<boolean>;
  /** Turns the PIN off after checking it. */
  removePin: (current: string) => Promise<boolean>;
  /** Unlocks after checking the PIN. */
  unlock: (pin: string) => Promise<boolean>;
}

const digest: Digest = (text) => Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, text);

function keyFor(uid: string): string {
  return `finstreak:pin:${uid}`;
}

function randomSalt(): string {
  const bytes = Crypto.getRandomBytes(16);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

const NO_PIN: PinLockApi = {
  hasPin: false,
  locked: false,
  setPin: async () => false,
  verifyPin: async () => false,
  changePin: async () => false,
  removePin: async () => false,
  unlock: async () => false,
};

const PinLockContext = createContext<PinLockApi>(NO_PIN);

export function usePinLock(): PinLockApi {
  return useContext(PinLockContext);
}

/**
 * Locks the app when a PIN is set: on start, and when the app goes to the
 * background. While locked, the app's screens are not mounted at all.
 */
export function PinLockProvider({ uid, children }: { uid: string; children: ReactNode }) {
  const [record, setRecord] = useState<PinRecord | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [locked, setLocked] = useState(false);

  useEffect(() => {
    let alive = true;
    AsyncStorage.getItem(keyFor(uid))
      .then((raw) => {
        if (!alive) return;
        const saved = raw ? (JSON.parse(raw) as PinRecord) : null;
        setRecord(saved);
        setLocked(saved !== null);
        setLoaded(true);
      })
      .catch(() => {
        if (alive) setLoaded(true);
      });
    return () => {
      alive = false;
    };
  }, [uid]);

  // Lock again whenever the app goes to the background.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'background' || state === 'inactive') setLocked(record !== null);
    });
    return () => sub.remove();
  }, [record]);

  const save = useCallback(
    async (next: PinRecord | null) => {
      if (next) await AsyncStorage.setItem(keyFor(uid), JSON.stringify(next));
      else await AsyncStorage.removeItem(keyFor(uid));
      setRecord(next);
    },
    [uid],
  );

  const api = useMemo<PinLockApi>(
    () => ({
      hasPin: record !== null,
      locked,
      setPin: async (pin) => {
        if (record) return false;
        await save(await makePinRecord(pin, digest, randomSalt()));
        return true;
      },
      verifyPin: async (pin) => (record ? pinMatches(record, pin, digest) : false),
      changePin: async (current, next) => {
        if (!record || !(await pinMatches(record, current, digest))) return false;
        await save(await makePinRecord(next, digest, randomSalt()));
        return true;
      },
      removePin: async (current) => {
        if (!record || !(await pinMatches(record, current, digest))) return false;
        await save(null);
        setLocked(false);
        return true;
      },
      unlock: async (pin) => {
        if (!record || !(await pinMatches(record, pin, digest))) return false;
        setLocked(false);
        return true;
      },
    }),
    [record, locked, save],
  );

  if (!loaded) return <View style={styles.blank} />;
  return (
    <PinLockContext.Provider value={api}>
      {locked && record ? <LockScreen onUnlock={api.unlock} /> : children}
    </PinLockContext.Provider>
  );
}

function LockScreen({ onUnlock }: { onUnlock: (pin: string) => Promise<boolean> }) {
  const styles = useStyles();
  const [error, setError] = useState<string | null>(null);
  return (
    <View style={styles.screen}>
      <Text style={styles.brand}>FinStreak</Text>
      <Text style={styles.title}>Enter your PIN</Text>
      <PinPad
        error={error}
        onComplete={async (pin) => {
          const ok = await onUnlock(pin);
          setError(ok ? null : 'Wrong PIN. Try again.');
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  blank: { flex: 1 },
});

const useStyles = makeStyles(() =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12 },
    brand: { fontSize: 14, fontWeight: '800', color: colors.primary, letterSpacing: 0.5 },
    title: { fontSize: 22, fontWeight: '700', color: colors.textDark, marginBottom: 8 },
  }),
);
