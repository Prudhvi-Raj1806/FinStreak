import * as AuthSession from 'expo-auth-session';

/**
 * Google access in the browser. Phones use google.native.ts instead.
 * Sign-in on the web goes through Firebase's popup (see session.tsx), so this
 * file only asks for Gmail access. It is the authorization-code flow with PKCE.
 */

const DISCOVERY = {
  authorizationEndpoint: 'https://accounts.google.com/o/oauth2/v2/auth',
  tokenEndpoint: 'https://oauth2.googleapis.com/token',
  revocationEndpoint: 'https://oauth2.googleapis.com/revoke',
};

export const GMAIL_SCOPE = 'https://www.googleapis.com/auth/gmail.readonly';

export interface GmailAccess {
  accessToken: string;
  /** Epoch milliseconds when the token stops working, or null when unknown. */
  expiresAt: number | null;
}

/** True when this build has the Google client IDs it needs. */
export function googleConfigured(): boolean {
  return !!process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
}

/** Phones only. The web signs in through Firebase's popup. */
export async function googleIdToken(): Promise<string | null> {
  return null;
}

/** Asks for read-only Gmail access. Null when the user closes the window or says no. Throws when Google fails. */
export async function askForGmail(): Promise<GmailAccess | null> {
  const clientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
  if (!clientId) return null;

  const request = new AuthSession.AuthRequest({
    clientId,
    scopes: ['openid', 'email', GMAIL_SCOPE],
    redirectUri: AuthSession.makeRedirectUri(),
    responseType: AuthSession.ResponseType.Code,
    usePKCE: true,
    extraParams: { access_type: 'online' },
  });

  const result = await request.promptAsync(DISCOVERY);
  if (result.type === 'error' && result.params.error !== 'access_denied') {
    throw new Error(`Google access failed: ${result.params.error ?? 'unknown'}`);
  }
  if (result.type !== 'success' || !result.params.code) return null;

  const tokens = await AuthSession.exchangeCodeAsync(
    {
      clientId,
      code: result.params.code,
      redirectUri: request.redirectUri,
      extraParams: { code_verifier: request.codeVerifier ?? '' },
    },
    DISCOVERY,
  );
  return {
    accessToken: tokens.accessToken,
    expiresAt: tokens.expiresIn ? Date.now() + tokens.expiresIn * 1000 : null,
  };
}

/** Ends the app's access at Google. The browser needs a working token for that, so it throws without one. */
export async function revokeGmail(accessToken: string | null): Promise<void> {
  if (!accessToken) throw new Error('No Gmail token to revoke');
  await AuthSession.revokeAsync({ token: accessToken }, DISCOVERY);
}

/** Phones only. The browser keeps no Google account for this app. */
export async function forgetGoogleAccount(): Promise<void> {}
