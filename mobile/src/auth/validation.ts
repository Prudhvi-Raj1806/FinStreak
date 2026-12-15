/** Plain-language messages for Firebase Auth error codes, and checks made before calling Firebase. */

const MESSAGES: Record<string, string> = {
  'auth/invalid-email': 'That email address does not look right.',
  'auth/missing-password': 'Enter your password.',
  'auth/weak-password': 'Use a password of at least 6 characters.',
  'auth/invalid-credential': 'Email or password is incorrect.',
  'auth/wrong-password': 'Email or password is incorrect.',
  'auth/user-not-found': 'Email or password is incorrect.',
  'auth/email-already-in-use': 'An account with this email already exists. Try signing in.',
  'auth/account-exists-with-different-credential': 'This email already has an account with a password. Sign in with your email instead.',
  'auth/popup-blocked': 'Your browser blocked the Google window. Allow pop-ups for this site and try again.',
  'auth/too-many-requests': 'Too many attempts. Wait a few minutes and try again.',
  'auth/network-request-failed': 'No network connection. Try again.',
  'auth/operation-not-allowed': 'This sign-in method is turned off for the app.',
  'auth/not-configured': 'Sign-in is not set up in this build.',
};

export function messageForAuthError(code: string | undefined): string {
  return (code && MESSAGES[code]) || 'Something went wrong. Try again.';
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Returns a problem to show the user, or null when the email is usable. */
export function checkEmail(email: string): string | null {
  const clean = email.trim();
  if (clean === '') return 'Enter your email address.';
  if (!EMAIL.test(clean)) return 'That email address does not look right.';
  return null;
}

/** Sign-in only needs a password. Sign-up enforces the minimum length Firebase requires. */
export function checkPassword(password: string, forSignUp: boolean): string | null {
  if (password === '') return 'Enter your password.';
  if (forSignUp && password.length < 6) return 'Use a password of at least 6 characters.';
  return null;
}
