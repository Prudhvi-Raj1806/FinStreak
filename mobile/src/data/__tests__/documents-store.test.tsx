import { act, useEffect } from 'react';
import { Text } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { clearDocumentFiles, keepDocument, removeDocument } from '@/files/documents';
import type { StoredDocument } from '@/domain/documents';
import { renderScreen } from '@/testing/render';
import { clearDocuments, purgeWebDocuments, useDocuments } from '../documents';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('@/files/documents', () => ({
  keepDocument: jest.fn(async (_source: string, _owner: string, name: string) => `file:///documents/${name}`),
  removeDocument: jest.fn(),
  clearDocumentFiles: jest.fn(async () => undefined),
}));

let mockUid = 'docs-a';
let latest: ReturnType<typeof useDocuments> | undefined;

function Probe() {
  const value = useDocuments(mockUid);
  useEffect(() => {
    latest = value;
  });
  return <Text>{value.documents.map((d) => d.name).join(', ') || 'none'}</Text>;
}

async function mount(uid: string) {
  mockUid = uid;
  const screen = await renderScreen(<Probe />);
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
  return screen;
}

beforeEach(() => jest.clearAllMocks());

it('shows the saved documents for this user, newest first', async () => {
  await AsyncStorage.setItem(
    'finstreak:documents:docs-a',
    JSON.stringify([
      { id: '1', name: 'Old', kind: 'Tax', uri: 'file:///1.pdf', addedAt: '2026-01-01T00:00:00.000Z' },
      { id: '2', name: 'New', kind: 'Insurance', uri: 'file:///2.jpg', addedAt: '2026-05-01T00:00:00.000Z' },
    ]),
  );
  const screen = await mount('docs-a');
  expect(screen.has('New, Old')).toBe(true);
  expect(latest?.loaded).toBe(true);
});

it('keeps a new file, lists it, and refuses a blank name', async () => {
  await mount('docs-b');
  await expect(latest!.add({ uri: 'file:///picked.jpg', name: 'scan.jpg' }, { name: '   ', kind: 'Other' })).rejects.toThrow(
    'Give the document a name.',
  );
  expect(keepDocument).not.toHaveBeenCalled();

  let doc: StoredDocument | undefined;
  await act(async () => {
    doc = await latest!.add({ uri: 'file:///picked.jpg', name: 'scan.PDF' }, { name: '  PAN   card ', kind: 'Identity' });
  });
  expect(doc?.name).toBe('PAN card');
  expect(doc?.kind).toBe('Identity');
  expect(doc?.uri).toMatch(/^file:\/\/\/documents\/doc-\d+-[a-z0-9]+\.pdf$/);
  expect(keepDocument).toHaveBeenCalledWith('file:///picked.jpg', 'docs-b', expect.stringMatching(/\.pdf$/));
  expect(JSON.parse((await AsyncStorage.getItem('finstreak:documents:docs-b')) ?? '[]')).toEqual([doc]);
});

it('removes a document and deletes its file', async () => {
  await mount('docs-c');
  let doc: StoredDocument | undefined;
  await act(async () => {
    doc = await latest!.add({ uri: 'file:///p.png', name: 'p.png' }, { name: 'Electricity bill', kind: 'Bills' });
  });
  act(() => latest!.remove(doc!.id));
  expect(removeDocument).toHaveBeenCalledWith(doc!.uri);
  expect(latest?.documents).toEqual([]);
  expect(JSON.parse((await AsyncStorage.getItem('finstreak:documents:docs-c')) ?? '[]')).toEqual([]);
});

it('clears this user\'s documents and their files', async () => {
  await mount('docs-d');
  await act(async () => {
    await latest!.add({ uri: 'file:///q.jpg', name: 'q.jpg' }, { name: 'Q', kind: 'Other' });
  });
  await act(async () => {
    await clearDocuments('docs-d');
  });
  expect(clearDocumentFiles).toHaveBeenCalledWith('docs-d');
  expect(latest?.documents).toEqual([]);
  expect(await AsyncStorage.getItem('finstreak:documents:docs-d')).toBeNull();
});

it('removes document lists for every user on the web at startup, and nothing else', async () => {
  const { Platform } = jest.requireActual<typeof import('react-native')>('react-native');
  const original = Platform.OS;
  Object.defineProperty(Platform, 'OS', { value: 'web', configurable: true });
  try {
    await AsyncStorage.setItem('finstreak:documents:old-user', '[]');
    await AsyncStorage.setItem('finstreak:documents:signed-out', '[]');
    await AsyncStorage.setItem('finstreak:receipts:old-user', '{}');
    await purgeWebDocuments();
    expect(await AsyncStorage.getItem('finstreak:documents:old-user')).toBeNull();
    expect(await AsyncStorage.getItem('finstreak:documents:signed-out')).toBeNull();
    expect(await AsyncStorage.getItem('finstreak:receipts:old-user')).toBe('{}');
  } finally {
    Object.defineProperty(Platform, 'OS', { value: original, configurable: true });
  }
});
