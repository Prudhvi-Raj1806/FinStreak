import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { AppState, StyleSheet, Text, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import { makePinRecord, pinMatches, type Digest, type PinRecord } from '@/auth/pin';
import { NO_ATTEMPTS, afterFailure, retryInMs, type AttemptState } from '@/auth/pin-lockout';
import { PinPad } from '@/ui/PinPad';
import { colors, makeStyles } from '@/ui/theme';

/** The device's own PIN lock. The record is stored per user on this device. */
export interface PinLockApi {
  /** A PIN is set for this user on this device. */
  hasPin: boolean;
  /** The app is covered by the lock screen right now. */
  locked: boolean;
  /** Seconds to wait before PIN checks are allowed again. Zero when not locked out. */
  retrySeconds: number;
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

function attemptsKeyFor(uid: string): string {
  return `finstreak:pin-attempts:${uid}`;
}

function randomSalt(): string {
  const bytes = Crypto.getRandomBytes(16);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

const NO_PIN: PinLockApi = {
  hasPin: false,
  locked: false,
  retrySeconds: 0,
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
  const [attempts, setAttempts] = useState<AttemptState>(NO_ATTEMPTS);
  const [now, setNow] = useState(() => Date.now());

  // While locked out, refresh the clock once a second so the wait on screen counts down.
  useEffect(() => {
    if (attempts.lockedUntil === null) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [attempts.lockedUntil]);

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

  // Wrong-PIN tries are remembered, so closing the app does not reset the lockout.
  useEffect(() => {
    let alive = true;
    AsyncStorage.getItem(attemptsKeyFor(uid))
      .then((raw) => {
        if (alive && raw) setAttempts(JSON.parse(raw) as AttemptState);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [uid]);

  const saveAttempts = useCallback(
    async (next: AttemptState) => {
      setAttempts(next);
      await AsyncStorage.setItem(attemptsKeyFor(uid), JSON.stringify(next)).catch(() => undefined);
    },
    [uid],
  );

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

  // Checks a PIN, counting wrong tries and refusing checks during a lockout.
  const checkPin = useCallback(
    async (pin: string): Promise<boolean> => {
      if (!record) return false;
      const current = Date.now();
      if (retryInMs(attempts, current) > 0) return false;
      if (await pinMatches(record, pin, digest)) {
        await saveAttempts(NO_ATTEMPTS);
        return true;
      }
      await saveAttempts(afterFailure(attempts, current));
      return false;
    },
    [record, attempts, saveAttempts],
  );

  const api = useMemo<PinLockApi>(
    () => ({
      hasPin: record !== null,
      locked,
      retrySeconds: Math.ceil(retryInMs(attempts, now) / 1000),
      setPin: async (pin) => {
        if (record) return false;
        await save(await makePinRecord(pin, digest, randomSalt()));
        return true;
      },
      verifyPin: checkPin,
      changePin: async (current, next) => {
        if (!(await checkPin(current))) return false;
        await save(await makePinRecord(next, digest, randomSalt()));
        return true;
      },
      removePin: async (current) => {
        if (!(await checkPin(current))) return false;
        await save(null);
        setLocked(false);
        return true;
      },
      unlock: async (pin) => {
        if (!(await checkPin(pin))) return false;
        setLocked(false);
        return true;
      },
    }),
    [record, locked, save, checkPin, now, attempts],
  );

  if (!loaded) return <View style={styles.blank} />;
  return (
    <PinLockContext.Provider value={api}>
      {locked && record ? <LockScreen onUnlock={api.unlock} retrySeconds={api.retrySeconds} /> : children}
    </PinLockContext.Provider>
  );
}

function LockScreen({ onUnlock, retrySeconds }: { onUnlock: (pin: string) => Promise<boolean>; retrySeconds: number }) {
  const styles = useStyles();
  const [error, setError] = useState<string | null>(null);
  return (
    <View style={styles.screen}>
      <Text style={styles.brand}>FinStreak</Text>
      <Text style={styles.title}>Enter your PIN</Text>
      <PinPad
        error={retrySeconds > 0 ? `Too many wrong tries. Wait ${retrySeconds} seconds.` : error}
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
