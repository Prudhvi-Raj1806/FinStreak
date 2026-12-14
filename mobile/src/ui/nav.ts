import { router } from 'expo-router';

/**
 * Goes back one screen. A page opened directly (for example after a reload on a
 * web address) has no history, so it goes to Home instead of failing.
 */
export function goBack(): void {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}
