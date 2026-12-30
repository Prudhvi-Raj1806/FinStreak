/**
 * Documents are kept on the phone app only. On the web they are not stored at all:
 * a browser keeps its storage after sign-out, so a document would stay behind for
 * the next person who uses the browser.
 */
const WEB_MESSAGE = 'Documents are kept on the phone app only.';

/** Refuses on the web, so nothing is stored there. */
export async function keepDocument(_sourceUri: string, _owner: string, _name: string): Promise<string> {
  throw new Error(WEB_MESSAGE);
}

/** Nothing is kept on the web, so there is nothing to remove. */
export function removeDocument(_uri: string): void {}

/** Nothing is kept on the web, so there is nothing to clear. */
export async function clearDocumentFiles(_owner: string): Promise<void> {}

/** Nothing is kept on the web, so there is nothing to open. */
export async function openDocument(_uri: string, _title: string): Promise<void> {
  throw new Error(WEB_MESSAGE);
}
