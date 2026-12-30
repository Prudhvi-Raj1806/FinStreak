/** Documents the user keeps in the app: a name, a kind, and a photo or PDF kept on this phone. */
export const DOCUMENT_KINDS = ['Tax', 'Insurance', 'Identity', 'Property', 'Bills', 'Other'] as const;
export type DocumentKind = (typeof DOCUMENT_KINDS)[number];

export interface StoredDocument {
  id: string;
  name: string;
  kind: DocumentKind;
  /** Where the kept copy is, on this phone or as a data link on the web. */
  uri: string;
  /** ISO time it was added. */
  addedAt: string;
}

export const MAX_DOCUMENT_NAME = 60;

/** The name with spaces tidied and the length capped, or null when nothing is left. */
export function cleanDocumentName(raw: string): string | null {
  const name = raw.replace(/\s+/g, ' ').trim().slice(0, MAX_DOCUMENT_NAME).trim();
  return name.length > 0 ? name : null;
}

/** Newest first. */
export function sortDocuments(docs: readonly StoredDocument[]): StoredDocument[] {
  return [...docs].sort((a, b) => b.addedAt.localeCompare(a.addedAt));
}

/** Kinds that have documents, in the order of DOCUMENT_KINDS, each with newest first. */
export function documentsByKind(docs: readonly StoredDocument[]): { kind: DocumentKind; items: StoredDocument[] }[] {
  const sorted = sortDocuments(docs);
  return DOCUMENT_KINDS.flatMap((kind) => {
    const items = sorted.filter((d) => d.kind === kind);
    return items.length > 0 ? [{ kind, items }] : [];
  });
}

/** Keeps only well-formed entries, so a damaged saved list cannot break the screen. */
export function parseDocuments(raw: string | null): StoredDocument[] {
  if (!raw) return [];
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(value)) return [];
  return value.filter(
    (v): v is StoredDocument =>
      typeof v === 'object' &&
      v !== null &&
      typeof (v as StoredDocument).id === 'string' &&
      typeof (v as StoredDocument).name === 'string' &&
      typeof (v as StoredDocument).uri === 'string' &&
      typeof (v as StoredDocument).addedAt === 'string' &&
      (DOCUMENT_KINDS as readonly string[]).includes((v as StoredDocument).kind),
  );
}

const MIME_BY_EXTENSION: Record<string, string> = {
  pdf: 'application/pdf',
  png: 'image/png',
  webp: 'image/webp',
  heic: 'image/heic',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
};

/**
 * The MIME type of a kept document. A web data link carries its type; a file
 * path is judged by its extension. Unknown types are treated as octet streams.
 */
export function documentMimeType(uri: string): string {
  const fromLink = /^data:([^;,]+)/.exec(uri);
  if (fromLink) return fromLink[1];
  const ext = uri.split('.').pop()?.toLowerCase() ?? '';
  return MIME_BY_EXTENSION[ext] ?? 'application/octet-stream';
}

export function isPdf(uri: string): boolean {
  return documentMimeType(uri) === 'application/pdf';
}
