import { firebaseConfigFrom } from '../config';
import { gateFor } from '../gate';
import { checkEmail, checkPassword, checkSignUp, initialsFor, joinName, messageForAuthError, splitName } from '../validation';

describe('firebaseConfigFrom', () => {
  it('returns the config when the required values are present', () => {
    expect(
      firebaseConfigFrom({ apiKey: ' key ', projectId: 'finella-dev', appId: '1:2:web:3', authDomain: '' }),
    ).toEqual({ apiKey: 'key', projectId: 'finella-dev', appId: '1:2:web:3', authDomain: undefined, messagingSenderId: undefined, storageBucket: undefined });
  });

  it('returns null when any required value is missing or blank', () => {
    expect(firebaseConfigFrom({ projectId: 'p', appId: 'a' })).toBeNull();
    expect(firebaseConfigFrom({ apiKey: 'k', projectId: ' ', appId: 'a' })).toBeNull();
    expect(firebaseConfigFrom({ apiKey: 'k', projectId: 'p' })).toBeNull();
  });
});

describe('messageForAuthError', () => {
  it('turns known codes into plain messages', () => {
    expect(messageForAuthError('auth/wrong-password')).toBe('Email or password is incorrect.');
    expect(messageForAuthError('auth/email-already-in-use')).toMatch(/already exists/);
  });

  it('gives a generic message for unknown or missing codes', () => {
    expect(messageForAuthError('auth/something-new')).toBe('Something went wrong. Try again.');
    expect(messageForAuthError(undefined)).toBe('Something went wrong. Try again.');
  });
});

describe('checkEmail', () => {
  it('accepts a normal address, ignoring surrounding spaces', () => {
    expect(checkEmail('  asha@example.com ')).toBeNull();
  });

  it('asks for an address when it is empty and rejects malformed ones', () => {
    expect(checkEmail('   ')).toBe('Enter your email address.');
    expect(checkEmail('asha@example')).toBe('That email address does not look right.');
    expect(checkEmail('asha example.com')).toBe('That email address does not look right.');
  });
});

describe('checkPassword', () => {
  it('needs a password to sign in', () => {
    expect(checkPassword('', false)).toBe('Enter your password.');
    expect(checkPassword('abc', false)).toBeNull();
  });

  it('needs at least six characters to create an account', () => {
    expect(checkPassword('12345', true)).toBe('Use a password of at least 6 characters.');
    expect(checkPassword('123456', true)).toBeNull();
  });
});

describe('gateFor', () => {
  it('shows a loader while the session loads, sign-in when signed out, and the app when signed in', () => {
    expect(gateFor('loading')).toBe('loading');
    expect(gateFor('signedOut')).toBe('signIn');
    expect(gateFor('signedIn')).toBe('app');
  });
});

describe('checkSignUp', () => {
  const good = { firstName: 'Priya', lastName: 'Sharma', phone: '+91 98765 43210', email: 'priya@example.com', password: 'secret1', confirmPassword: 'secret1' };

  it('accepts a complete form', () => {
    expect(checkSignUp(good)).toBeNull();
  });

  it('names the first field that needs attention', () => {
    expect(checkSignUp({ ...good, firstName: ' ', lastName: '' })).toBe('Enter your first name.');
    expect(checkSignUp({ ...good, lastName: '' })).toBe('Enter your last name.');
    expect(checkSignUp({ ...good, phone: '' })).toBe('Enter your phone number.');
    expect(checkSignUp({ ...good, phone: '12 34 56' })).toBe('Enter a valid phone number.');
    expect(checkSignUp({ ...good, email: 'priya' })).toBe('That email address does not look right.');
    expect(checkSignUp({ ...good, password: '123' })).toBe('Use a password of at least 6 characters.');
    expect(checkSignUp({ ...good, confirmPassword: 'secret2' })).toBe('Passwords do not match.');
  });
});

describe('profile names', () => {
  it('join into one name and split back', () => {
    expect(joinName(' Priya ', ' Sharma ')).toBe('Priya Sharma');
    expect(joinName('Priya', '')).toBe('Priya');
    expect(splitName('Priya Sharma Rao')).toEqual({ first: 'Priya', last: 'Sharma Rao' });
    expect(splitName(null)).toEqual({ first: '', last: '' });
  });

  it('give the initials for the avatar', () => {
    expect(initialsFor('priya sharma', null)).toBe('PS');
    expect(initialsFor('Priya', null)).toBe('P');
    expect(initialsFor(null, 'asha@example.com')).toBe('A');
    expect(initialsFor(null, null)).toBe('F');
  });
});
