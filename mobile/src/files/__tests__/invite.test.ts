import { Share } from 'react-native';
import { systemScreenOpen } from '@/auth/away';
import { INVITE_MESSAGE, shareInvite } from '../invite';

afterEach(() => jest.restoreAllMocks());

it('shares the invite without the PIN lock closing the page behind it', async () => {
  const share = jest.spyOn(Share, 'share').mockImplementation(async () => {
    expect(systemScreenOpen()).toBe(true);
    return { action: 'sharedAction', activityType: undefined };
  });
  expect(await shareInvite()).toBeNull();
  expect(share).toHaveBeenCalledWith({ message: INVITE_MESSAGE });
  expect(systemScreenOpen()).toBe(false);
});

it('treats closing the share sheet as a choice, and reports a real failure', async () => {
  jest.spyOn(Share, 'share').mockRejectedValueOnce(Object.assign(new Error('closed'), { name: 'AbortError' }));
  expect(await shareInvite()).toBeNull();
  jest.spyOn(Share, 'share').mockRejectedValueOnce(new Error('no app'));
  await expect(shareInvite()).rejects.toThrow('no app');
});
