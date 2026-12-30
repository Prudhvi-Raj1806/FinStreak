import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { clearDocumentFiles, keepDocument, removeDocument } from '@/files/documents';
import { cleanDocumentName, parseDocuments, sortDocuments, type DocumentKind, type StoredDocument } from '@/domain/documents';

/**
 * Documents the user keeps in the app. They are kept on this device only: the
 * files are not sent to the server, so they do not follow the user to another phone.
 */
export interface PickedDocument {
  /** Where the picked file is right now (a cache copy on the phone). */
  uri: string;
  /** The file's own name, used only for its extension. */
  name: string;
}

const lists = new Map<string, StoredDocument[]>();
const listeners = new Set<() => void>();

const keyFor = (uid: string | null) => `finstreak:documents:${uid ?? 'signed-out'}`;

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function publish(key: string, docs: StoredDocument[]) {
  lists.set(key, docs);
  for (const listener of listeners) listener();
}

function extensionOf(fileName: string): string {
  return /\.([a-z0-9]{1,5})$/i.exec(fileName)?.[1]?.toLowerCase() ?? 'bin';
}

/** The user's documents, newest first, and ways to add or remove one. */
export function useDocuments(uid: string | null): {
  documents: StoredDocument[];
  loaded: boolean;
  add: (picked: PickedDocument, input: { name: string; kind: DocumentKind }) => Promise<StoredDocument>;
  remove: (id: string) => void;
} {
  const owner = uid ?? 'signed-out';
  const key = keyFor(uid);
  const list = useSyncExternalStore(subscribe, () => lists.get(key), () => undefined);

  useEffect(() => {
    // Nothing is kept on the web, so there is nothing to read there.
    if (Platform.OS === 'web' || lists.has(key)) return;
    AsyncStorage.getItem(key)
      .catch(() => null)
      .then((raw) => {
        if (!lists.has(key)) publish(key, parseDocuments(raw));
      });
  }, [key]);

  const save = useCallback(
    (next: StoredDocument[]) => {
      publish(key, next);
      void AsyncStorage.setItem(key, JSON.stringify(next)).catch(() => undefined);
    },
    [key],
  );

  const add = useCallback(
    async (picked: PickedDocument, input: { name: string; kind: DocumentKind }) => {
      const name = cleanDocumentName(input.name);
      if (!name) throw new Error('Give the document a name.');
      // Saving before the list has loaded would overwrite the documents already kept.
      if (!lists.has(key)) throw new Error('Documents are still loading.');
      const id = `doc-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const uri = await keepDocument(picked.uri, owner, `${id}.${extensionOf(picked.name)}`);
      const doc: StoredDocument = { id, name, kind: input.kind, uri, addedAt: new Date().toISOString() };
      save([...(lists.get(key) ?? []), doc]);
      return doc;
    },
    [key, owner, save],
  );

  const remove = useCallback(
    (id: string) => {
      const current = lists.get(key);
      const gone = current?.find((d) => d.id === id);
      if (!current || !gone) return;
      save(current.filter((d) => d.id !== id));
      removeDocument(gone.uri);
    },
    [key, save],
  );

  return { documents: list ? sortDocuments(list) : [], loaded: list !== undefined, add, remove };
}

/**
 * Removes every saved document list on the web, for every user, including any
 * left by an earlier build. Run at startup, since the browser keeps its storage.
 */
export async function purgeWebDocuments(): Promise<void> {
  if (Platform.OS !== 'web') return;
  const keys = await AsyncStorage.getAllKeys();
  const ours = keys.filter((k) => k.startsWith('finstreak:documents:'));
  if (ours.length > 0) await AsyncStorage.multiRemove(ours);
}

/** Forgets every document for this user and deletes the files from this phone. */
export async function clearDocuments(uid: string | null): Promise<void> {
  const key = keyFor(uid);
  // The list is forgotten even if a file cannot be deleted, so nothing points at a file that is gone.
  await clearDocumentFiles(uid ?? 'signed-out').catch(() => undefined);
  publish(key, []);
  await AsyncStorage.removeItem(key).catch(() => undefined);
}
