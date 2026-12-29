/**
 * Links that open the app. On iPhone, Google's sign-in returns through its own
 * link and handles it itself, so the router must not treat it as a page: it
 * would leave the current screen for "not found". If the app was closed
 * meanwhile, it opens on Home.
 */
export function redirectSystemPath({ path, initial }: { path: string; initial: boolean }): string | null {
  if (!path.startsWith('com.googleusercontent.apps.')) return path;
  return initial ? '/' : null;
}
