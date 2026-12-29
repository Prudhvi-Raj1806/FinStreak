import { Platform } from 'react-native';
import { GoogleSignin } from '@react-native-google-signin/google-signin';
import { redirectSystemPath } from '@/app/+native-intent';
import { nativeSchemeFor } from '../../../google-scheme';
import { connectGmail, disconnectGmail, forgetGmail, gmailAccessToken } from '@/import/gmail/auth';
import { GMAIL_SCOPE, askForGmail, googleConfigured, googleIdToken, revokeGmail } from '../google';

jest.mock('@react-native-google-signin/google-signin', () => ({
  GoogleSignin: {
    configure: jest.fn(),
    hasPlayServices: jest.fn(async () => true),
    signOut: jest.fn(async () => null),
    signIn: jest.fn(),
    getTokens: jest.fn(),
    clearCachedAccessToken: jest.fn(async () => null),
    revokeAccess: jest.fn(async () => null),
  },
}));

const google = GoogleSignin as unknown as Record<string, jest.Mock>;
const originalOS = Platform.OS;
const originalWeb = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;

beforeEach(() => {
  jest.clearAllMocks();
  Platform.OS = 'android';
  process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID = 'web-id';
  delete process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;
});

afterAll(() => {
  Platform.OS = originalOS;
  if (originalWeb === undefined) delete process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
  else process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID = originalWeb;
});

describe('Google sign-in on phones', () => {
  it('shows the account picker and returns the ID token for the web client', async () => {
    google.signIn.mockResolvedValue({ type: 'success', data: { idToken: 'id-token', scopes: [] } });
    expect(await googleIdToken()).toBe('id-token');
    expect(google.configure).toHaveBeenCalledWith(expect.objectContaining({ webClientId: 'web-id', scopes: [] }));
    expect(google.signOut.mock.invocationCallOrder[0]).toBeLessThan(google.signIn.mock.invocationCallOrder[0]);
  });

  it('treats closing the picker as a cancel, and a missing token as a failure', async () => {
    google.signIn.mockResolvedValueOnce({ type: 'cancelled', data: null });
    expect(await googleIdToken()).toBeNull();
    google.signIn.mockResolvedValueOnce({ type: 'success', data: { idToken: null, scopes: [] } });
    await expect(googleIdToken()).rejects.toThrow('no ID token');
  });

  it('is off without the client IDs the platform needs', async () => {
    expect(googleConfigured()).toBe(true);
    Platform.OS = 'ios';
    expect(googleConfigured()).toBe(false);
    Platform.OS = 'android';
    process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID = '';
    expect(await googleIdToken()).toBeNull();
    expect(google.signIn).not.toHaveBeenCalled();
  });
});

describe('Gmail access on phones', () => {
  it('returns a new token, not one Android kept from before', async () => {
    google.signIn.mockResolvedValue({ type: 'success', data: { idToken: 'x', scopes: ['email', GMAIL_SCOPE] } });
    google.getTokens.mockResolvedValueOnce({ accessToken: 'old' }).mockResolvedValueOnce({ accessToken: 'new' });
    const access = await askForGmail();
    expect(access?.accessToken).toBe('new');
    expect(access?.expiresAt).toBeGreaterThan(Date.now());
    expect(google.clearCachedAccessToken).toHaveBeenCalledWith('old');
  });

  it('gives nothing when the user leaves Gmail unticked', async () => {
    google.signIn.mockResolvedValue({ type: 'success', data: { idToken: 'x', scopes: ['email'] } });
    expect(await askForGmail()).toBeNull();
    expect(google.getTokens).not.toHaveBeenCalled();
  });

  it('forgets the account even when Google cannot be reached to end access', async () => {
    google.revokeAccess.mockRejectedValueOnce(new Error('offline'));
    await expect(revokeGmail('t')).rejects.toThrow('offline');
    expect(google.signOut).toHaveBeenCalled();
  });

  it('always lets the user pick the account, so it never reuses the last person’s', async () => {
    google.signIn.mockResolvedValue({ type: 'cancelled', data: null });
    await askForGmail();
    expect(google.signOut.mock.invocationCallOrder[0]).toBeLessThan(google.signIn.mock.invocationCallOrder[0]);
  });

  it('forgets the token and the account when the user signs out of the app', async () => {
    google.signIn.mockResolvedValue({ type: 'success', data: { idToken: 'x', scopes: [GMAIL_SCOPE] } });
    google.getTokens.mockResolvedValue({ accessToken: 'token' });
    await connectGmail();
    expect(gmailAccessToken()).toBe('token');
    google.signOut.mockClear();
    await forgetGmail();
    expect(gmailAccessToken()).toBeNull();
    expect(google.signOut).toHaveBeenCalledTimes(1);
  });

  it('drops an answer from Google that arrives after the user signed out', async () => {
    let answer: (v: unknown) => void = () => undefined;
    google.signIn.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    google.getTokens.mockResolvedValue({ accessToken: 'late' });
    const pending = connectGmail();
    await forgetGmail();
    answer({ type: 'success', data: { idToken: 'x', scopes: [GMAIL_SCOPE] } });
    expect(await pending).toBeNull();
    expect(gmailAccessToken()).toBeNull();
  });

  it('ends access at Google even after the token has expired, and says when it could not', async () => {
    google.signIn.mockResolvedValue({ type: 'success', data: { idToken: 'x', scopes: [GMAIL_SCOPE] } });
    google.getTokens.mockResolvedValue({ accessToken: 'token' });
    await connectGmail();
    expect(gmailAccessToken(Date.now() + 2 * 60 * 60 * 1000)).toBeNull();
    expect(await disconnectGmail()).toBe(true);
    expect(google.revokeAccess).toHaveBeenCalledTimes(1);
    google.revokeAccess.mockRejectedValueOnce(new Error('offline'));
    expect(await disconnectGmail()).toBe(false);
  });
});

it("keeps the current screen when Google's iPhone link returns to the app", () => {
  const link = `${nativeSchemeFor('1234-abc.apps.googleusercontent.com')}:/oauth2redirect?code=abc`;
  expect(redirectSystemPath({ path: link, initial: false })).toBeNull();
  expect(redirectSystemPath({ path: link, initial: true })).toBe('/');
  expect(redirectSystemPath({ path: '/goals', initial: false })).toBe('/goals');
  expect(nativeSchemeFor('not-a-client')).toBeNull();
});
