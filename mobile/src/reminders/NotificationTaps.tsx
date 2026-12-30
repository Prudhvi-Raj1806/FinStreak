import { useEffect } from 'react';
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { routeForNotification } from './tapRoute';

/**
 * Opens the matching screen when the user taps one of the app's reminders, both
 * while the app is open and when a tap is what started it. Renders nothing.
 */
export function NotificationTaps(): null {
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const open = (identifier: string | undefined) => {
      const route = identifier ? routeForNotification(identifier) : null;
      if (route) router.push(route as never);
    };
    // A tap that launched the app arrives here, not as an event.
    let handled = false;
    void Notifications.getLastNotificationResponseAsync()
      .then((response) => {
        if (handled || !response) return;
        handled = true;
        open(response.notification.request.identifier);
      })
      .catch(() => undefined);
    const sub = Notifications.addNotificationResponseReceivedListener((response) => {
      handled = true;
      open(response.notification.request.identifier);
    });
    return () => sub.remove();
  }, []);
  return null;
}
