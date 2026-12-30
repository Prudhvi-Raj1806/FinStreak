import { documentMimeType } from '@/domain/documents';

/**
 * Keeps documents (photos and PDFs). On the web there is no file store, so the
 * file is kept as a data link instead. The phone version copies it into the
 * app's folder for that user, so the whole folder can be cleared at once.
 */

/** Reads the file at `sourceUri` and keeps it under `name` for this user. Returns where it is kept. */
export async function keepDocument(sourceUri: string, _owner: string, name: string): Promise<string> {
  const blob = await (await fetch(sourceUri)).blob();
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('The file could not be read.'));
    reader.readAsDataURL(blob.type ? blob : new Blob([blob], { type: documentMimeType(name) }));
  });
}

/** Removes a kept document. Nothing is kept as a file on the web, so there is nothing to remove. */
export function removeDocument(_uri: string): void {}

/** Removes every document kept for this user. Nothing is kept as a file on the web. */
export async function clearDocumentFiles(_owner: string): Promise<void> {}

/** Opens a kept document in a new download, so it can be saved or viewed. */
export async function openDocument(uri: string, title: string): Promise<void> {
  const link = document.createElement('a');
  link.href = uri;
  link.download = title;
  document.body.appendChild(link);
  link.click();
  link.remove();
}
