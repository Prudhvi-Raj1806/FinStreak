import { useCallback, useEffect, useSyncExternalStore } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { clearReceiptFiles, keepReceipt, removeReceipt, type PickedImage } from '@/files/receipts';

/**
 * Receipt photos, by transaction. They are kept on this device only: they are
 * not sent to the server, so they do not follow the user to another phone.
 */
type ReceiptMap = Record<string, string>;

const maps = new Map<string, ReceiptMap>();
const listeners = new Set<() => void>();

const keyFor = (uid: string | null) => `finstreak:receipts:${uid ?? 'signed-out'}`;

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function publish(key: string, map: ReceiptMap) {
  maps.set(key, map);
  for (const listener of listeners) listener();
}

function parse(raw: string | null): ReceiptMap {
  try {
    return raw ? (JSON.parse(raw) as ReceiptMap) : {};
  } catch {
    return {};
  }
}

/** The receipt photo for one transaction, and ways to add or remove it. */
export function useReceipt(uid: string | null, txnId: string): {
  uri: string | null;
  loaded: boolean;
  attach: (picked: PickedImage) => Promise<void>;
  remove: () => void;
} {
  const owner = uid ?? 'signed-out';
  const key = keyFor(uid);
  const map = useSyncExternalStore(subscribe, () => maps.get(key), () => undefined);

  useEffect(() => {
    if (maps.has(key)) return;
    AsyncStorage.getItem(key)
      .catch(() => null)
      .then((raw) => {
        if (!maps.has(key)) publish(key, parse(raw));
      });
  }, [key]);

  const save = useCallback(
    (next: ReceiptMap) => {
      publish(key, next);
      void AsyncStorage.setItem(key, JSON.stringify(next)).catch(() => undefined);
    },
    [key],
  );

  const attach = useCallback(
    async (picked: PickedImage) => {
      // Saving before the list has loaded would overwrite the photos already kept.
      if (!maps.has(key)) throw new Error('Receipts are still loading.');
      const name = `${txnId}-${Date.now()}.jpg`;
      const kept = await keepReceipt(picked, owner, name);
      const current = maps.get(key) ?? {};
      const previous = current[txnId];
      save({ ...current, [txnId]: kept });
      if (previous) removeReceipt(previous);
    },
    [key, owner, save, txnId],
  );

  const remove = useCallback(() => {
    const current = maps.get(key);
    if (!current || !current[txnId]) return;
    const { [txnId]: gone, ...rest } = current;
    save(rest);
    removeReceipt(gone);
  }, [key, save, txnId]);

  return { uri: map?.[txnId] ?? null, loaded: map !== undefined, attach, remove };
}

/** Forgets every receipt for this user and deletes the photos from this phone. */
export async function clearReceipts(uid: string | null): Promise<void> {
  const key = keyFor(uid);
  // The list is forgotten even if a file cannot be deleted, so nothing points at a photo that is gone.
  await clearReceiptFiles(uid ?? 'signed-out').catch(() => undefined);
  publish(key, {});
  await AsyncStorage.removeItem(key).catch(() => undefined);
}
