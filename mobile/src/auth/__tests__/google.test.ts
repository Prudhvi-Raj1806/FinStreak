import { Platform } from 'react-native';
import * as AuthSession from 'expo-auth-session';
import { googleConfigured, googleIdToken } from '../google';

const ID = '1234-abc.apps.googleusercontent.com';
const mockPrompt = jest.fn();
const mockRequest = jest.fn();

jest.mock('expo-auth-session', () => ({
  AuthRequest: class {
    redirectUri: string;
    codeVerifier = 'verifier';
    constructor(config: { redirectUri: string }) {
      mockRequest(config);
      this.redirectUri = config.redirectUri;
    }
    promptAsync = () => mockPrompt();
  },
  exchangeCodeAsync: jest.fn(),
  makeRedirectUri: () => 'finstreak://redirect',
  ResponseType: { Code: 'code' },
  Prompt: { SelectAccount: 'select_account' },
}));

const exchange = AuthSession.exchangeCodeAsync as jest.Mock;
const originalOS = Platform.OS;

beforeEach(() => {
  jest.clearAllMocks();
  Platform.OS = 'android';
  process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID = ID;
});

afterAll(() => {
  Platform.OS = originalOS;
  delete process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID;
});

it('exchanges the code for an ID token, using the Android client and PKCE', async () => {
  mockPrompt.mockResolvedValue({ type: 'success', params: { code: 'c1' } });
  exchange.mockResolvedValue({ idToken: 'id-token' });
  expect(await googleIdToken()).toBe('id-token');
  expect(mockRequest).toHaveBeenCalledWith(
    expect.objectContaining({ clientId: ID, usePKCE: true, scopes: ['openid', 'email', 'profile'], redirectUri: 'com.googleusercontent.apps.1234-abc:/oauth2redirect' }),
  );
  expect(exchange.mock.calls[0][0]).toMatchObject({ clientId: ID, code: 'c1', extraParams: { code_verifier: 'verifier' } });
});

it('treats closing the window or saying no as a cancel', async () => {
  mockPrompt.mockResolvedValueOnce({ type: 'dismiss' });
  expect(await googleIdToken()).toBeNull();
  mockPrompt.mockResolvedValueOnce({ type: 'error', params: { error: 'access_denied' } });
  expect(await googleIdToken()).toBeNull();
  expect(exchange).not.toHaveBeenCalled();
});

it('fails when Google reports an error or sends no ID token', async () => {
  mockPrompt.mockResolvedValueOnce({ type: 'error', params: { error: 'invalid_request' } });
  await expect(googleIdToken()).rejects.toThrow('invalid_request');
  mockPrompt.mockResolvedValueOnce({ type: 'success', params: { code: 'c1' } });
  exchange.mockResolvedValueOnce({ accessToken: 'a' });
  await expect(googleIdToken()).rejects.toThrow('no ID token');
});

it('is off when the build has no client ID', async () => {
  process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID = '';
  expect(googleConfigured()).toBe(false);
  expect(await googleIdToken()).toBeNull();
  expect(mockPrompt).not.toHaveBeenCalled();
});
