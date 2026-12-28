import * as AuthSession from 'expo-auth-session';
import { GOOGLE_DISCOVERY, askGoogle, googleConfigured } from '@/auth/google';

/**
 * Gmail's read-only access, separate from the app's Google sign-in. The access
 * token lives in memory for this run of the app. It is not written to disk.
 */

const GMAIL_SCOPE = 'https://www.googleapis.com/auth/gmail.readonly';

/** True when a client ID is set for this platform. The Gmail button is hidden until it is. */
export function gmailConfigured(): boolean {
  return googleConfigured();
}

interface Session {
  accessToken: string;
  /** Epoch milliseconds when the token stops working, or null when unknown. */
  expiresAt: number | null;
}

let session: Session | null = null;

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
  const tokens = await askGoogle(['openid', 'email', GMAIL_SCOPE]);
  if (!tokens) return null;
  session = {
    accessToken: tokens.accessToken,
    expiresAt: tokens.expiresIn ? Date.now() + tokens.expiresIn * 1000 : null,
  };
  return session.accessToken;
}

/** Revokes the token with Google and forgets it. Safe to call when not connected. */
export async function disconnectGmail(): Promise<void> {
  const current = session;
  session = null;
  if (!current) return;
  try {
    await AuthSession.revokeAsync({ token: current.accessToken }, GOOGLE_DISCOVERY);
  } catch {
    // The token is already forgotten here. A failed revoke only leaves the grant
    // active at Google, which the user can remove from their Google account.
  }
}
