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

export interface SignUpDetails {
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  password: string;
  confirmPassword: string;
}

/** A phone number needs at least seven digits. Spaces, dashes and a country code are fine. */
export function checkPhone(phone: string): string | null {
  if (phone.trim() === '') return 'Enter your phone number.';
  if (phone.replace(/\D/g, '').length < 7) return 'Enter a valid phone number.';
  return null;
}

/** The first problem with the sign-up form, in the order the fields appear, or null. */
export function checkSignUp(d: SignUpDetails): string | null {
  if (d.firstName.trim() === '') return 'Enter your first name.';
  if (d.lastName.trim() === '') return 'Enter your last name.';
  return (
    checkPhone(d.phone) ??
    checkEmail(d.email) ??
    checkPassword(d.password, true) ??
    (d.password !== d.confirmPassword ? 'Passwords do not match.' : null)
  );
}

/** One profile name from the two fields. The account keeps a single name. */
export function joinName(first: string, last: string): string {
  return `${first.trim()} ${last.trim()}`.trim();
}

/** The two fields from the profile name: the first word, then the rest. */
export function splitName(name: string | null): { first: string; last: string } {
  const [first = '', ...rest] = (name ?? '').trim().split(/\s+/);
  return { first, last: rest.join(' ') };
}

/** Up to two initials from the name, or the first letter of the email. */
export function initialsFor(name: string | null, email: string | null): string {
  const { first, last } = splitName(name);
  return (`${first.charAt(0)}${last.charAt(0)}` || (email ?? '').charAt(0) || 'F').toUpperCase();
}

/** Sign-in only needs a password. Sign-up enforces the minimum length Firebase requires. */
export function checkPassword(password: string, forSignUp: boolean): string | null {
  if (password === '') return 'Enter your password.';
  if (forSignUp && password.length < 6) return 'Use a password of at least 6 characters.';
  return null;
}
