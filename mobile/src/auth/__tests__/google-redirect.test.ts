import { redirectSystemPath } from '@/app/+native-intent';
import { nativeSchemeFor } from '../../../google-scheme';
import { nativeRedirectFor, redirectUriFor } from '../google-redirect';

const ID = '503765405760-sckgpslkpeh6egqso83q5u7u2i77l4he.apps.googleusercontent.com';

describe('Google redirect URI', () => {
  it('builds the native redirect from the client ID for Android and iOS', () => {
    expect(nativeRedirectFor(ID)).toBe('com.googleusercontent.apps.503765405760-sckgpslkpeh6egqso83q5u7u2i77l4he:/oauth2redirect');
    expect(redirectUriFor('android', ID, () => 'unused')).toBe(nativeRedirectFor(ID));
    expect(redirectUriFor('ios', ID, () => 'unused')).toBe(nativeRedirectFor(ID));
  });

  it('uses the app default redirect for a web client', () => {
    expect(redirectUriFor('web', ID, () => 'finstreak://redirect')).toBe('finstreak://redirect');
  });
});

describe('the return link on phones', () => {
  it('uses the scheme the app declares when it is built', () => {
    expect(nativeRedirectFor(ID)).toBe(`${nativeSchemeFor(ID)}:/oauth2redirect`);
    expect(nativeSchemeFor('')).toBeNull();
    expect(nativeSchemeFor(undefined)).toBeNull();
    expect(nativeSchemeFor('not-a-client')).toBeNull();
  });

  it('does not move the user off the import screen', () => {
    const link = `${nativeRedirectFor(ID)}?code=abc`;
    expect(redirectSystemPath({ path: link, initial: false })).toBeNull();
    expect(redirectSystemPath({ path: link, initial: true })).toBe('/');
    expect(redirectSystemPath({ path: '/goals', initial: false })).toBe('/goals');
  });
});
