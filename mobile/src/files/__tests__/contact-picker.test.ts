import { Platform } from 'react-native';

const mockPickContact = jest.fn(async () => ({ name: 'Asha Rao', phone: '+919999900000' }));
jest.mock('expo-modules-core', () => ({
  requireNativeModule: () => ({ pickContact: mockPickContact }),
}));

import { pickContact } from '../../../modules/contact-picker';

afterEach(() => {
  Object.defineProperty(Platform, 'OS', { value: 'ios', configurable: true });
  mockPickContact.mockClear();
});

it('returns the chosen contact on Android', async () => {
  Object.defineProperty(Platform, 'OS', { value: 'android', configurable: true });
  await expect(pickContact()).resolves.toEqual({ name: 'Asha Rao', phone: '+919999900000' });
  expect(mockPickContact).toHaveBeenCalledTimes(1);
});

it('does nothing on other platforms', async () => {
  Object.defineProperty(Platform, 'OS', { value: 'ios', configurable: true });
  await expect(pickContact()).resolves.toBeNull();
  expect(mockPickContact).not.toHaveBeenCalled();
});
