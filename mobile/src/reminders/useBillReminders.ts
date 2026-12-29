import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';
import { usePreference, usePreferencesLoaded } from '@/data/preferences';
import { useLedger } from '@/data/transactions';
import { planBillReminders } from './billReminders';
import { syncBillReminders } from './billNotifications';

/**
 * Keeps the bill and EMI reminders matched to the bills in the ledger. Runs
 * when bills change, when the app comes back to the front (so a passed day is
 * dropped), and only while the notifications setting is on. A failure to set a
 * reminder must not disturb the app.
 */
export function useBillReminders(): void {
  const { bills } = useLedger();
  const loaded = usePreferencesLoaded();
  const on = usePreference('pushNotifs') === 'true';

  useEffect(() => {
    if (Platform.OS === 'web' || !loaded) return;
    const update = () => {
      const plans = on ? planBillReminders(bills, new Date()) : [];
      void syncBillReminders(plans).catch(() => undefined);
    };
    update();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') update();
    });
    return () => sub.remove();
  }, [loaded, on, bills]);
}
