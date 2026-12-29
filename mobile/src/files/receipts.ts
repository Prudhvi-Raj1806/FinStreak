/**
 * Keeps receipt photos. On the web there is no file store, so the photo is kept
 * as a data link instead. The phone version copies it into the app's folder for
 * that user, so it can be cleared as one folder.
 */
export interface PickedImage {
  uri: string;
  base64?: string | null;
}

/** Keeps the picked photo for this user under this name and returns where it is kept. */
export async function keepReceipt(picked: PickedImage, _owner: string, _name: string): Promise<string> {
  if (!picked.base64) throw new Error('The photo could not be read.');
  return `data:image/jpeg;base64,${picked.base64}`;
}

/** Removes a kept photo. Nothing is kept on the web, so there is nothing to remove. */
export function removeReceipt(_uri: string): void {}

/** Removes every photo kept for this user. Nothing is kept on the web. */
export async function clearReceiptFiles(_owner: string): Promise<void> {}
