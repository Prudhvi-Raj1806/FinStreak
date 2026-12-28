import { isGoogleReturn } from '@/auth/google-redirect';

/**
 * Links that open the app. Google's return link is read by the screen that
 * asked for it (sign-in or Gmail import), so the router must not treat it as a
 * page: it would leave that screen for "not found". If the app was closed meanwhile, it opens on Home.
 */
export function redirectSystemPath({ path, initial }: { path: string; initial: boolean }): string | null {
  if (!isGoogleReturn(path)) return path;
  return initial ? '/' : null;
}
