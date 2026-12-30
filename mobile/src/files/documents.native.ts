import { Directory, File, Paths } from 'expo-file-system';
import { shareAsync } from 'expo-sharing';
import { forSystemScreen } from '@/auth/away';
import { documentMimeType } from '@/domain/documents';

/** The folder holding one user's documents. */
function folderFor(owner: string): Directory {
  return new Directory(Paths.document, 'documents', encodeURIComponent(owner));
}

/**
 * Moves the picked file into the user's folder, where it stays until removed. A
 * move, not a copy, so the picker's cache copy does not stay behind on the phone.
 */
export async function keepDocument(sourceUri: string, owner: string, name: string): Promise<string> {
  const folder = folderFor(owner);
  if (!folder.exists) folder.create({ intermediates: true });
  const target = new File(folder, name);
  await new File(sourceUri).move(target);
  return target.uri;
}

/** Deletes a kept document from the app's folder. */
export function removeDocument(uri: string): void {
  const file = new File(uri);
  if (file.exists) file.delete();
}

/** Deletes the user's whole documents folder, with every file in it. */
export async function clearDocumentFiles(owner: string): Promise<void> {
  const folder = folderFor(owner);
  if (folder.exists) folder.delete();
}

/** Hands a kept document to the phone's share sheet, where it can be saved or sent. */
export async function openDocument(uri: string, title: string): Promise<void> {
  await forSystemScreen(() => shareAsync(uri, { mimeType: documentMimeType(uri), dialogTitle: title }));
}
