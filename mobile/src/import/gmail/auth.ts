import { askForGmail, googleConfigured, revokeGmail, type GmailAccess } from '@/auth/google';

/**
 * Gmail's read-only access, separate from the app's Google sign-in. The access
 * token lives in memory for this run of the app. It is not written to disk.
 */

/** True when this build has the Google client IDs. The Gmail button is hidden until it does. */
export function gmailConfigured(): boolean {
  return googleConfigured();
}

let session: GmailAccess | null = null;

/** The current access token, or null when Gmail is not connected or the token has expired. */
export function gmailAccessToken(now: number = Date.now()): string | null {
  if (!session) return null;
  if (session.expiresAt !== null && now >= session.expiresAt) {
    session = null;
    return null;
  }
  return session.accessToken;
}

/** Asks the user to grant Gmail read-only access. Resolves with the token, or null if denied or cancelled. */
export async function connectGmail(): Promise<string | null> {
  session = await askForGmail();
  return session?.accessToken ?? null;
}

/** Ends the access at Google and forgets the token. Safe to call when not connected. */
export async function disconnectGmail(): Promise<void> {
  const current = session;
  session = null;
  if (!current) return;
  try {
    await revokeGmail(current.accessToken);
  } catch {
    // The token is already forgotten here. A failed revoke only leaves the grant
    // active at Google, which the user can remove from their Google account.
  }
}
