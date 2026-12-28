import { useEffect, useRef } from 'react';
import { Alert } from 'react-native';
import { router } from 'expo-router';
import { useLedger } from '@/data/transactions';
import { isStreakBroken, recoveryAvailable, resetIfLapsed, applyRecovery } from '@/domain/streak';

/**
 * When the Home opens, a lapsed streak is dealt with once, as the Flutter app
 * does. A free user is offered Premium, and a declined offer resets the streak.
 * A premium user with this month's recovery unused is offered it. Otherwise the
 * lapsed streak starts again from zero.
 */
export function useStreakRecoveryPrompt(premium: boolean | null): void {
  const { streak, saveStreak } = useLedger();
  const done = useRef(false);

  useEffect(() => {
    // Wait until the premium answer is in, so a premium user is not shown the upgrade.
    if (premium === null || done.current) return;
    done.current = true;
    const now = new Date();
    if (!isStreakBroken(streak, now)) return;

    if (!premium) {
      Alert.alert(
        'Streak lapsed',
        'Upgrade to Premium to recover a missed day — you get 1 streak recovery every month.',
        [
          { text: 'Not now', style: 'cancel', onPress: () => saveStreak(resetIfLapsed(streak, now)) },
          { text: 'Go Premium', onPress: () => router.push('/premium') },
        ],
      );
      return;
    }

    if (recoveryAvailable(streak, now)) {
      Alert.alert(
        'Use streak recovery?',
        `Your streak lapsed. You have 1 recovery this month — use it to save your ${streak.currentStreak}-day streak.`,
        [
          { text: 'No Thanks', style: 'cancel', onPress: () => saveStreak(resetIfLapsed(streak, now)) },
          { text: 'Use Recovery', onPress: () => saveStreak(applyRecovery(streak, now)) },
        ],
      );
      return;
    }

    saveStreak(resetIfLapsed(streak, now));
  }, [premium, streak, saveStreak]);
}
