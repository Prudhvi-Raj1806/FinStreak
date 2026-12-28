import { useCallback, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * The phone number the user gives at sign-up. It is kept on this device only:
 * the server has no place for it, so it does not follow the user to another device.
 */
const keyFor = (uid: string) => `finstreak:phone:${uid}`;

export async function savePhone(uid: string, phone: string): Promise<void> {
  const clean = phone.trim();
  if (clean === '') await AsyncStorage.removeItem(keyFor(uid));
  else await AsyncStorage.setItem(keyFor(uid), clean);
}

/** The saved number, empty when there is none, and a way to change it. */
export function usePhone(uid: string | null): { phone: string; loaded: boolean; save: (phone: string) => Promise<void> } {
  const [stored, setStored] = useState<{ uid: string | null; phone: string }>({ uid: null, phone: '' });

  useEffect(() => {
    if (!uid) return;
    let live = true;
    AsyncStorage.getItem(keyFor(uid))
      .catch(() => null)
      .then((value) => {
        if (live) setStored({ uid, phone: value ?? '' });
      });
    return () => {
      live = false;
    };
  }, [uid]);

  const save = useCallback(
    async (phone: string) => {
      if (!uid) return;
      await savePhone(uid, phone);
      setStored({ uid, phone: phone.trim() });
    },
    [uid],
  );

  const loaded = stored.uid === uid;
  return { phone: loaded ? stored.phone : '', loaded, save };
}
