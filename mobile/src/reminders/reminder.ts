import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { forSystemScreen } from '@/auth/away';

/**
 * The 9 PM reminder to reconcile, as a single local notification. The app sets
 * the next one each time it opens or a reconcile finishes, so a day that is
 * already reconciled is never reminded. Nothing is sent from a server.
 */
const REMINDER_ID = 'reconcile-reminder';
const CHANNEL_ID = 'reconcile_reminders';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

// One change at a time, so a cancel cannot overtake the schedule before it.
let queue: Promise<unknown> = Promise.resolve();
function inOrder<T>(work: () => Promise<T>): Promise<T> {
  const next = queue.then(work, work);
  queue = next.catch(() => undefined);
  return next;
}

/** Android shows the permission question only once a channel exists. */
async function prepareChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
    name: 'Streak Reminders',
    description: 'Daily reminder to reconcile your accounts',
    // The plugin misses this export, which the types and the package both have.
    // eslint-disable-next-line import/namespace
    importance: Notifications.AndroidImportance.HIGH,
  });
}

/** Asks to show notifications if the system still allows asking. Returns whether they are allowed. */
export async function askToNotify(): Promise<boolean> {
  try {
    await prepareChannel();
    const current = await Notifications.getPermissionsAsync();
    if (current.granted) return true;
    if (!current.canAskAgain) return false;
    return (await forSystemScreen(() => Notifications.requestPermissionsAsync())).granted;
  } catch {
    return false;
  }
}

/** Sets the reminder for this time, replacing any earlier one. */
export function scheduleReminder(at: Date): Promise<void> {
  return inOrder(async () => {
    await prepareChannel();
    await Notifications.cancelScheduledNotificationAsync(REMINDER_ID);
    await Notifications.scheduleNotificationAsync({
      identifier: REMINDER_ID,
      content: { title: '🔥 Keep your streak alive!', body: "Don't forget to reconcile today's accounts" },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId: CHANNEL_ID },
    });
  });
}

export function cancelReminder(): Promise<void> {
  return inOrder(() => Notifications.cancelScheduledNotificationAsync(REMINDER_ID));
}
