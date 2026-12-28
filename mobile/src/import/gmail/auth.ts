import { Platform } from 'react-native';
import * as AuthSession from 'expo-auth-session';
import { redirectUriFor, type GoogleClientKind } from './redirect';

/**
 * Gmail's read-only access, separate from the app's Google sign-in. Uses the
 * authorization-code flow with PKCE, so no client secret is needed in the app.
 *
 * The client IDs come from public EXPO_PUBLIC_ settings, one per platform, as
 * Google issues them: Android and iOS clients are tied to the app's package or
 * bundle and signing key. The access token lives in memory for this run of the
 * app. It is not written to disk.
 */

const GMAIL_SCOPE = 'https://www.googleapis.com/auth/gmail.readonly';
const DISCOVERY = {
  authorizationEndpoint: 'https://accounts.google.com/o/oauth2/v2/auth',
  tokenEndpoint: 'https://oauth2.googleapis.com/token',
  revocationEndpoint: 'https://oauth2.googleapis.com/revoke',
};

function clientFor(): { id: string; kind: GoogleClientKind } | null {
  const kind: GoogleClientKind = Platform.OS === 'android' ? 'android' : Platform.OS === 'ios' ? 'ios' : 'web';
  const id =
    kind === 'android'
      ? process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID
      : kind === 'ios'
        ? process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID
        : process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
  return id && id !== '' ? { id, kind } : null;
}

/** True when a client ID is set for this platform. The Gmail button is hidden until it is. */
export function gmailConfigured(): boolean {
  return clientFor() !== null;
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
  const client = clientFor();
  if (!client) return null;
  const id = client.id;

  const request = new AuthSession.AuthRequest({
    clientId: id,
    scopes: ['openid', 'email', GMAIL_SCOPE],
    redirectUri: redirectUriFor(client.kind, id, () => AuthSession.makeRedirectUri()),
    responseType: AuthSession.ResponseType.Code,
    usePKCE: true,
    extraParams: { access_type: 'online' },
  });

  const result = await request.promptAsync(DISCOVERY);
  if (result.type !== 'success' || !result.params.code) return null;

  const tokens = await AuthSession.exchangeCodeAsync(
    {
      clientId: id,
      code: result.params.code,
      redirectUri: request.redirectUri,
      extraParams: { code_verifier: request.codeVerifier ?? '' },
    },
    DISCOVERY,
  );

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
    await AuthSession.revokeAsync({ token: current.accessToken }, DISCOVERY);
  } catch {
    // The token is already forgotten here. A failed revoke only leaves the grant
    // active at Google, which the user can remove from their Google account.
  }
}
