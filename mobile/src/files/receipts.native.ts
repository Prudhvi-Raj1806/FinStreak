import { Directory, File, Paths } from 'expo-file-system';
import type { PickedImage } from './receipts';

export type { PickedImage } from './receipts';

/** Copies the picked photo into the app's own folder, where it stays until removed. */
export async function keepReceipt(picked: PickedImage, name: string): Promise<string> {
  const folder = new Directory(Paths.document, 'receipts');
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
