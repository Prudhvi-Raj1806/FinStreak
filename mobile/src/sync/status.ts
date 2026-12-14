/** What the sync layer is doing, and what Settings tells the user about it. */

export type SyncState = 'off' | 'idle' | 'syncing' | 'error';

/** Sync runs only for a signed-in user on a build that knows where the website API is. */
export function canSync(opts: { apiConfigured: boolean; signedIn: boolean }): boolean {
  return opts.apiConfigured && opts.signedIn;
}

const SYNC_ERRORS: Record<string, string> = {
  'Sign in required': 'Sign in again to sync.',
};

/** A plain-language line for Settings. */
export function describeSync(state: SyncState, lastSyncedAt: Date | null, error: string | null, now: Date): string {
  if (state === 'off') return 'Sync is not set up in this build.';
  if (state === 'syncing') return 'Syncing…';
  if (state === 'error') {
    return error ? (SYNC_ERRORS[error] ?? `Sync failed: ${error}`) : 'Sync failed. Try again.';
  }
  if (!lastSyncedAt) return 'Not synced yet.';
  const minutes = Math.floor((now.getTime() - lastSyncedAt.getTime()) / 60000);
  if (minutes < 1) return 'Synced just now.';
  if (minutes < 60) return `Synced ${minutes} min ago.`;
  const hours = Math.floor(minutes / 60);
  return hours < 24 ? `Synced ${hours} h ago.` : `Synced on ${lastSyncedAt.toLocaleDateString('en-IN')}.`;
}
