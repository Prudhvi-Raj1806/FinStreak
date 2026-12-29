import { Directory, File, Paths } from 'expo-file-system';
import type { PickedImage } from './receipts';

export type { PickedImage } from './receipts';

/** The folder holding one user's receipt photos. */
function folderFor(owner: string): Directory {
  return new Directory(Paths.document, 'receipts', encodeURIComponent(owner));
}

/** Copies the picked photo into the user's folder, where it stays until removed. */
export async function keepReceipt(picked: PickedImage, owner: string, name: string): Promise<string> {
  const folder = folderFor(owner);
  if (!folder.exists) folder.create({ intermediates: true });
  const target = new File(folder, name);
  await new File(picked.uri).copy(target);
  return target.uri;
}

/** Deletes a kept photo from the app's folder. */
export function removeReceipt(uri: string): void {
  const file = new File(uri);
  if (file.exists) file.delete();
}

/** Deletes the user's whole receipts folder, with every photo in it. */
export async function clearReceiptFiles(owner: string): Promise<void> {
  const folder = folderFor(owner);
  if (folder.exists) folder.delete();
}
