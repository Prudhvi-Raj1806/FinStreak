import { useEffect, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useLedger } from '@/data/transactions';
import { usePinLock } from '@/auth/PinLock';
import { OnboardingFlow } from '@/onboarding/OnboardingFlow';
import { colors } from '@/ui/theme';

function keyFor(uid: string): string {
  return `finstreak:onboarded:${uid}`;
}

/**
 * Shows the first-run setup until it is finished, then the app. Someone who
 * already has an account or a PIN on this device has used the app before, so
 * they skip it.
 */
export function OnboardingGate({ uid, children }: { uid: string; children: ReactNode }) {
  const { accounts } = useLedger();
  const pin = usePinLock();
  // Read once, when the app opens. Setup adds an account and a PIN of its own,
  // and those must not count as existing data.
  const [existingUser] = useState(() => accounts.length > 0 || pin.hasPin);
  const [done, setDone] = useState<boolean | null>(null);

  useEffect(() => {
    let alive = true;
    AsyncStorage.getItem(keyFor(uid))
      .then(async (raw) => {
        if (!alive) return;
        if (raw === 'done') {
          setDone(true);
          return;
        }
        if (existingUser) {
          await AsyncStorage.setItem(keyFor(uid), 'done').catch(() => undefined);
          if (alive) setDone(true);
          return;
        }
        setDone(false);
      })
      .catch(() => {
        // A storage error must not lock someone out of the app.
        if (alive) setDone(true);
      });
    return () => {
      alive = false;
    };
  }, [uid, existingUser]);

  if (done === null) return <View style={{ flex: 1, backgroundColor: colors.background }} />;
  if (done) return <>{children}</>;

  return (
    <OnboardingFlow
      onDone={async () => {
        await AsyncStorage.setItem(keyFor(uid), 'done').catch(() => undefined);
        setDone(true);
      }}
    />
  );
}
