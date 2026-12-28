import AsyncStorage from '@react-native-async-storage/async-storage';
import ProfileScreen from '@/app/profile';
import { SignInScreen } from '@/auth/SignInScreen';
import { CURRENCY_KEY, OnboardingFlow } from '@/onboarding/OnboardingFlow';
import { renderScreen } from '@/testing/render';

// The first render loads the whole React Native tree, which can take several seconds.
jest.setTimeout(30000);

const mockSession = {
  configured: true,
  uid: 'u1',
  email: 'priya@example.com',
  displayName: 'Priya Sharma',
  photoURL: null,
  isGuest: false,
  googleAvailable: true,
  signInWithGoogle: jest.fn(async () => null),
  signUpWithEmail: jest.fn(async () => null),
  signInWithEmail: jest.fn(async () => null),
  updateDisplayName: jest.fn(async () => null),
};
jest.mock('@/auth/session', () => ({ useSession: () => mockSession }));
jest.mock('@/auth/PinLock', () => ({ usePinLock: () => ({ setPin: async () => true }) }));
jest.mock('@/data/transactions', () => ({ useLedger: () => ({ addAccount: jest.fn() }) }));
jest.mock('expo-router', () => ({ router: { back: jest.fn(), replace: jest.fn(), canGoBack: () => true } }));
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null, MaterialIcons: () => null }));

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
});

it('asks for every detail at sign-up and sends them together', async () => {
  const ui = await renderScreen(<SignInScreen />);
  expect(ui.has('Welcome back')).toBe(true);
  expect(ui.has('Phone number')).toBe(false);
  await ui.press('New here? Create an account');
  expect(ui.has('Start tracking your money with FinStreak')).toBe(true);
  await ui.type('First name', 'Priya');
  await ui.type('Last name', 'Sharma');
  await ui.type('Phone number', '+91 98765 43210');
  await ui.type('Email', 'priya@example.com');
  await ui.type('Password', 'secret1');
  await ui.type('Confirm password', 'secret1');
  await ui.press('I am 18 or older. FinStreak is not for anyone under 18.');
  await ui.press('Create account');
  expect(mockSession.signUpWithEmail).toHaveBeenCalledWith({
    firstName: 'Priya', lastName: 'Sharma', phone: '+91 98765 43210', email: 'priya@example.com', password: 'secret1', confirmPassword: 'secret1',
  });
});

it('offers Google sign-in only when this build can use it, after the age check', async () => {
  const ui = await renderScreen(<SignInScreen />);
  await ui.press('I am 18 or older. FinStreak is not for anyone under 18.');
  await ui.press('Continue with Google');
  expect(mockSession.signInWithGoogle).toHaveBeenCalledTimes(1);
  await ui.unmount();

  mockSession.googleAvailable = false;
  const without = await renderScreen(<SignInScreen />);
  expect(without.has('Continue with Google')).toBe(false);
  mockSession.googleAvailable = true;
});

it('shows the saved details on Profile and saves changes', async () => {
  await AsyncStorage.setItem('finstreak:phone:u1', '9876543210');
  const ui = await renderScreen(<ProfileScreen />);
  expect(ui.value('First name')).toBe('Priya');
  expect(ui.value('Last name')).toBe('Sharma');
  expect(ui.value('Phone number')).toBe('9876543210');
  expect(ui.has('PS')).toBe(true);

  await ui.type('Phone number', '123');
  await ui.press('Save details');
  expect(ui.has('Enter a valid phone number.')).toBe(true);
  expect(mockSession.updateDisplayName).not.toHaveBeenCalled();

  await ui.type('Last name', 'Rao');
  await ui.type('Phone number', '91234 56789');
  await ui.press('Save details');
  expect(ui.has('Details saved.')).toBe(true);
  expect(mockSession.updateDisplayName).toHaveBeenCalledWith('Priya Rao');
  expect(await AsyncStorage.getItem('finstreak:phone:u1')).toBe('91234 56789');
});

it('asks for a currency before the PIN and remembers it', async () => {
  const ui = await renderScreen(<OnboardingFlow onDone={() => {}} />);
  await ui.press('Get started');
  expect(ui.has('Choose your currency')).toBe(true);
  await ui.press('USD, US Dollar');
  await ui.press('Continue');
  expect(ui.has('Create a 4-digit PIN')).toBe(true);
  expect(await AsyncStorage.getItem(CURRENCY_KEY)).toBe('USD');
});
