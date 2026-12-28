import { Platform } from 'react-native';
import * as AuthSession from 'expo-auth-session';
import { redirectUriFor, type GoogleClientKind } from './google-redirect';

/**
 * Asks the user for Google access in the system browser. Sign-in on phones and
 * Gmail import both use it. It is the authorization-code flow with PKCE, so no
 * client secret is needed in the app.
 *
 * The client IDs come from public EXPO_PUBLIC_ settings, one per platform, as
 * Google issues them: Android and iOS clients are tied to the app's package or
 * bundle and signing key.
 */

export const GOOGLE_DISCOVERY = {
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

/** True when a client ID is set for this platform. */
export function googleConfigured(): boolean {
  return clientFor() !== null;
}

/**
 * Resolves with Google's tokens, or null when the user closes the window or says
 * no. Throws when Google or the network fails.
 */
export async function askGoogle(scopes: string[], prompt?: AuthSession.Prompt): Promise<AuthSession.TokenResponse | null> {
  const client = clientFor();
  if (!client) return null;

  const request = new AuthSession.AuthRequest({
    clientId: client.id,
    scopes,
    redirectUri: redirectUriFor(client.kind, client.id, () => AuthSession.makeRedirectUri()),
    responseType: AuthSession.ResponseType.Code,
    usePKCE: true,
    ...(prompt ? { prompt } : {}),
    extraParams: { access_type: 'online' },
  });

  const result = await request.promptAsync(GOOGLE_DISCOVERY);
  if (result.type === 'error' && result.params.error !== 'access_denied') {
    throw new Error(`Google sign-in failed: ${result.params.error ?? 'unknown'}`);
  }
  if (result.type !== 'success' || !result.params.code) return null;

  return AuthSession.exchangeCodeAsync(
    {
      clientId: client.id,
      code: result.params.code,
      redirectUri: request.redirectUri,
      extraParams: { code_verifier: request.codeVerifier ?? '' },
    },
    GOOGLE_DISCOVERY,
  );
}

/** The signed-in Google account's ID token, which Firebase takes for sign-in. Null when the user cancels. */
export async function googleIdToken(): Promise<string | null> {
  const tokens = await askGoogle(['openid', 'email', 'profile'], AuthSession.Prompt.SelectAccount);
  if (!tokens) return null;
  if (!tokens.idToken) throw new Error('Google sent no ID token');
  return tokens.idToken;
}
