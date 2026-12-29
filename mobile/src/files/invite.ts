import { Platform, Share } from 'react-native';
import { forSystemScreen } from '@/auth/away';

export const INVITE_MESSAGE =
  "Let's split expenses on FinStreak! 💸 Track who owes what and settle up easily. https://www.finstreak.app";

/**
 * Offers the invite through the phone's share sheet, so the user picks the app and
 * the person, and FinStreak never sees their contacts. A browser without a share
 * sheet copies the message instead. Resolves to a note to show, or null.
 */
export async function shareInvite(): Promise<string | null> {
  if (Platform.OS === 'web' && typeof navigator.share !== 'function') {
    await navigator.clipboard.writeText(INVITE_MESSAGE);
    return 'Invite copied. Paste it in any chat.';
  }
  try {
    await forSystemScreen(() => Share.share({ message: INVITE_MESSAGE }));
  } catch (e) {
    // A browser reports closing its share sheet as an error.
    if ((e as { name?: string }).name !== 'AbortError') throw e;
  }
  return null;
}
