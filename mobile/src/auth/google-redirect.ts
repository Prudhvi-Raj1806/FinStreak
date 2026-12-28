/**
 * The redirect URI for Google sign-in. Google's iOS and Android client IDs need
 * a native redirect built from the client ID, not the app's own scheme. A web
 * client uses the registered web redirect. Pure, so it can be tested directly.
 */
export type GoogleClientKind = 'android' | 'ios' | 'web';

/** The native redirect for an Android or iOS client: com.googleusercontent.apps.<id prefix>:/oauth2redirect. */
export function nativeRedirectFor(clientId: string): string {
  const prefix = clientId.split('.')[0];
  return `com.googleusercontent.apps.${prefix}:/oauth2redirect`;
}

/** Returns the redirect URI for a client of [kind]. [makeDefault] supplies the web redirect. */
export function redirectUriFor(kind: GoogleClientKind, clientId: string, makeDefault: () => string): string {
  return kind === 'web' ? makeDefault() : nativeRedirectFor(clientId);
}

/** True for the link Google opens after sign-in on a phone. */
export function isGoogleReturn(url: string): boolean {
  return url.startsWith('com.googleusercontent.apps.');
}
