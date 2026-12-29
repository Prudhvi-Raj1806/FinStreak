import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import type { BillReminderPlan } from './billReminders';

/** Bill reminders have their own prefix, so a re-plan only replaces these and never the 9 PM reminder. */
const PREFIX = 'bill-reminder:';
const CHANNEL_ID = 'bill_reminders';

async function prepareChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
    name: 'Bill Reminders',
    description: 'Reminds you before a bill or EMI is due',
    // eslint-disable-next-line import/namespace
    importance: Notifications.AndroidImportance.HIGH,
  });
}

/**
 * Replaces every scheduled bill reminder with [plans]. Does nothing unless the
 * app is allowed to show notifications, so no permission prompt is raised here.
 */
export async function syncBillReminders(plans: BillReminderPlan[]): Promise<void> {
  const current = await Notifications.getPermissionsAsync();
  if (!current.granted) return;
  await prepareChannel();
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  for (const s of scheduled) {
    if (s.identifier.startsWith(PREFIX)) await Notifications.cancelScheduledNotificationAsync(s.identifier);
  }
  for (const p of plans) {
    await Notifications.scheduleNotificationAsync({
      identifier: PREFIX + p.key,
      content: { title: p.title, body: p.body },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: p.at, channelId: CHANNEL_ID },
    });
  }
}
