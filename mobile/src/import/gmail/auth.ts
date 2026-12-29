import { askForGmail, forgetGoogleAccount, googleConfigured, revokeGmail, type GmailAccess } from '@/auth/google';
import { forgetReadEmails } from './read';

/**
 * Gmail's read-only access, separate from the app's Google sign-in. The access
 * token lives in memory for this run of the app. It is not written to disk.
 */

/** True when this build has the Google client IDs. The Gmail button is hidden until it does. */
export function gmailConfigured(): boolean {
  return googleConfigured();
}

let session: GmailAccess | null = null;
/** Goes up whenever access is dropped, so an answer from Google that arrives later is not kept. */
let generation = 0;

/** Drops the token and what was read with it. */
function drop(): void {
  session = null;
  generation++;
  forgetReadEmails();
}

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
  const started = generation;
  const access = await askForGmail();
  if (started !== generation) {
    // The user signed out or disconnected while Google's window was open.
    await forgetGmail();
    return null;
  }
  session = access;
  return access?.accessToken ?? null;
}

/**
 * Forgets the token and ends the access at Google. Resolves false when Google did
 * not confirm it: the access is then still listed in the user's Google account.
 */
export async function disconnectGmail(): Promise<boolean> {
  const token = session?.accessToken ?? null;
  drop();
  try {
    await revokeGmail(token);
    return true;
  } catch {
    return false;
  }
}

/** Forgets the Gmail token and Google account on this device. Called when the user signs out of the app. */
export async function forgetGmail(): Promise<void> {
  drop();
  try {
    await forgetGoogleAccount();
  } catch {
    // Nothing was remembered, or Google Play services is missing. Every request shows the picker anyway.
  }
}
