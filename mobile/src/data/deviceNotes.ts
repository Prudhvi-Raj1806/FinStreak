import { useCallback, useEffect, useSyncExternalStore } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Short notes kept on this device only, by record. The server has no place for
 * them, so they do not follow the user to another phone.
 */
export type NoteBook = 'holding-notes';

const BOOKS: NoteBook[] = ['holding-notes'];

type Notes = Record<string, string>;

const books = new Map<string, Notes>();
const listeners = new Set<() => void>();

const keyFor = (book: NoteBook, uid: string | null) => `finstreak:${book}:${uid ?? 'signed-out'}`;

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function publish(key: string, notes: Notes) {
  books.set(key, notes);
  for (const listener of listeners) listener();
}

function parse(raw: string | null): Notes {
  try {
    return raw ? (JSON.parse(raw) as Notes) : {};
  } catch {
    return {};
  }
}

/** The notes in one book, and ways to change them. Nothing is saved until the notes have loaded. */
export function useDeviceNotes(uid: string | null, book: NoteBook): {
  notes: Notes | undefined;
  setNote: (id: string, text: string) => void;
  removeNote: (id: string) => void;
} {
  const key = keyFor(book, uid);
  const notes = useSyncExternalStore(subscribe, () => books.get(key), () => undefined);

  useEffect(() => {
    if (books.has(key)) return;
    AsyncStorage.getItem(key)
      .catch(() => null)
      .then((raw) => {
        if (!books.has(key)) publish(key, parse(raw));
      });
  }, [key]);

  const write = useCallback(
    (next: Notes) => {
      publish(key, next);
      void AsyncStorage.setItem(key, JSON.stringify(next)).catch(() => undefined);
    },
    [key],
  );

  const setNote = useCallback(
    (id: string, text: string) => {
      const current = books.get(key);
      if (!current) return;
      const trimmed = text.trim();
      if (trimmed === '') {
        const { [id]: _gone, ...rest } = current;
        write(rest);
      } else {
        write({ ...current, [id]: trimmed });
      }
    },
    [key, write],
  );

  const removeNote = useCallback(
    (id: string) => {
      const current = books.get(key);
      if (!current || !(id in current)) return;
      const { [id]: _gone, ...rest } = current;
      write(rest);
    },
    [key, write],
  );

  return { notes, setNote, removeNote };
}

/** Forgets every device-only note for this user. */
export async function clearDeviceNotes(uid: string | null): Promise<void> {
  for (const book of BOOKS) {
    const key = keyFor(book, uid);
    publish(key, {});
    await AsyncStorage.removeItem(key).catch(() => undefined);
  }
}
