import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import type { BillReminderPlan } from './billReminders';

/** Bill reminders have their own prefix, so a re-plan only replaces these and never the 9 PM reminder. */
const PREFIX = 'bill-reminder:';
const CHANNEL_ID = 'bill_reminders';

// One change at a time, so a sync cannot reschedule after a clear has run.
let queue: Promise<unknown> = Promise.resolve();
function inOrder<T>(work: () => Promise<T>): Promise<T> {
  const next = queue.then(work, work);
  queue = next.catch(() => undefined);
  return next;
}

async function prepareChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
    name: 'Bill Reminders',
    description: 'Reminds you before a bill or EMI is due',
    // eslint-disable-next-line import/namespace
    importance: Notifications.AndroidImportance.HIGH,
  });
}

async function cancelBillReminders(): Promise<void> {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  for (const s of scheduled) {
    if (s.identifier.startsWith(PREFIX)) await Notifications.cancelScheduledNotificationAsync(s.identifier);
  }
}

/**
 * Replaces every scheduled bill reminder with [plans]. Does nothing unless the
 * app is allowed to show notifications, so no permission prompt is raised here.
 */
export function syncBillReminders(plans: BillReminderPlan[]): Promise<void> {
  return inOrder(async () => {
    const current = await Notifications.getPermissionsAsync();
    if (!current.granted) return;
    await prepareChannel();
    await cancelBillReminders();
    for (const p of plans) {
      await Notifications.scheduleNotificationAsync({
        identifier: PREFIX + p.key,
        content: { title: p.title, body: p.body },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: p.at, channelId: CHANNEL_ID },
      });
    }
  });
}

/**
 * Removes every bill reminder, scheduled and already shown, whatever the
 * permission state. Run when the session ends, so the next person on this
 * phone never sees a bill or amount from the last account.
 */
export function clearBillReminders(): Promise<void> {
  return inOrder(async () => {
    await cancelBillReminders();
    const shown = await Notifications.getPresentedNotificationsAsync();
    for (const n of shown) {
      if (n.request.identifier.startsWith(PREFIX)) await Notifications.dismissNotificationAsync(n.request.identifier);
    }
  });
}
