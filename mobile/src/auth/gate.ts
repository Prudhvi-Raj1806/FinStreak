export type AuthStatus = 'loading' | 'signedOut' | 'signedIn';

/** Decides what the app shows: a loading state, the sign-in screen, or the app. */
export function gateFor(status: AuthStatus): 'loading' | 'signIn' | 'app' {
  if (status === 'loading') return 'loading';
  return status === 'signedIn' ? 'app' : 'signIn';
}
