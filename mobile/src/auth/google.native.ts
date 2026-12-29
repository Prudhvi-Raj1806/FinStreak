import { Platform } from 'react-native';
import { GoogleSignin } from '@react-native-google-signin/google-signin';
import { forSystemScreen } from './away';
import type { GmailAccess } from './google';

/**
 * Google access on phones, through Google's own account picker, as in the old
 * app. Android identifies the app by its package name and signing key, so an
 * Android client with that key's SHA-1 must exist in the Google Cloud project.
 * The ID token is made for the web client, which is the one Firebase accepts.
 */

export const GMAIL_SCOPE = 'https://www.googleapis.com/auth/gmail.readonly';
/** Google's access tokens last an hour. Ask again a little earlier. */
const TOKEN_LIFE_MS = 50 * 60 * 1000;

/** True when this build has the Google client IDs it needs. */
export function googleConfigured(): boolean {
  if (!process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID) return false;
  return Platform.OS !== 'ios' || !!process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;
}

function configure(scopes: string[]): void {
  GoogleSignin.configure({
    webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
    iosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID || undefined,
    scopes,
  });
}

/** Gets ready to ask. The last account is forgotten first, so the user always picks one. */
async function prepare(scopes: string[]): Promise<void> {
  configure(scopes);
  // On Android this offers an update when Google Play services is too old, then throws.
  await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
  await GoogleSignin.signOut();
}

/** The chosen Google account's ID token, which Firebase takes for sign-in. Null when the user cancels. */
export async function googleIdToken(): Promise<string | null> {
  if (!googleConfigured()) return null;
  await prepare([]);
  const result = await GoogleSignin.signIn();
  if (result.type !== 'success') return null;
  if (!result.data.idToken) throw new Error('Google sent no ID token');
  return result.data.idToken;
}

/** Asks for read-only Gmail access. Null when the user cancels or leaves Gmail unticked. Throws when Google fails. */
export async function askForGmail(): Promise<GmailAccess | null> {
  if (!googleConfigured()) return null;
  await prepare([GMAIL_SCOPE]);
  const result = await forSystemScreen(() => GoogleSignin.signIn());
  if (result.type !== 'success' || !result.data.scopes.includes(GMAIL_SCOPE)) return null;
  // Android may hand back an old token it kept. Drop that one and take a new one.
  const kept = await GoogleSignin.getTokens();
  await GoogleSignin.clearCachedAccessToken(kept.accessToken);
  const { accessToken } = await GoogleSignin.getTokens();
  return { accessToken, expiresAt: Date.now() + TOKEN_LIFE_MS };
}

/** Ends the app's access at Google. It works from the account Google remembers, so an expired token does not matter. */
export async function revokeGmail(): Promise<void> {
  configure([GMAIL_SCOPE]);
  try {
    await GoogleSignin.revokeAccess();
  } finally {
    await GoogleSignin.signOut();
  }
}

/** Forgets the chosen Google account on this phone, so the next person does not get it. */
export async function forgetGoogleAccount(): Promise<void> {
  if (!googleConfigured()) return;
  configure([]);
  await GoogleSignin.signOut();
}
