import {
  cleanDocumentName,
  documentMimeType,
  documentsByKind,
  isPdf,
  MAX_DOCUMENT_NAME,
  parseDocuments,
  sortDocuments,
  type StoredDocument,
} from '../documents';

const doc = (over: Partial<StoredDocument> & Pick<StoredDocument, 'id' | 'kind' | 'addedAt'>): StoredDocument => ({
  name: over.id,
  uri: `file:///documents/${over.id}.jpg`,
  ...over,
});

describe('cleanDocumentName', () => {
  it('tidies spaces and trims the ends', () => {
    expect(cleanDocumentName('  PAN   card ')).toBe('PAN card');
  });

  it('returns null when nothing is left', () => {
    expect(cleanDocumentName('   ')).toBeNull();
    expect(cleanDocumentName('')).toBeNull();
  });

  it('caps the length', () => {
    expect(cleanDocumentName('x'.repeat(200))).toHaveLength(MAX_DOCUMENT_NAME);
  });
});

describe('sortDocuments and documentsByKind', () => {
  const docs = [
    doc({ id: 'a', kind: 'Bills', addedAt: '2026-01-01T00:00:00.000Z' }),
    doc({ id: 'b', kind: 'Tax', addedAt: '2026-03-01T00:00:00.000Z' }),
    doc({ id: 'c', kind: 'Bills', addedAt: '2026-02-01T00:00:00.000Z' }),
  ];

  it('puts the newest first', () => {
    expect(sortDocuments(docs).map((d) => d.id)).toEqual(['b', 'c', 'a']);
  });

  it('groups by kind in the fixed kind order, skipping empty kinds', () => {
    const groups = documentsByKind(docs);
    expect(groups.map((g) => g.kind)).toEqual(['Tax', 'Bills']);
    expect(groups[1].items.map((d) => d.id)).toEqual(['c', 'a']);
  });
});

describe('parseDocuments', () => {
  it('reads nothing from a missing or broken list', () => {
    expect(parseDocuments(null)).toEqual([]);
    expect(parseDocuments('not json')).toEqual([]);
    expect(parseDocuments('{"id":"x"}')).toEqual([]);
  });

  it('keeps only well-formed entries', () => {
    const good = doc({ id: 'ok', kind: 'Other', addedAt: '2026-01-01T00:00:00.000Z' });
    const raw = JSON.stringify([good, { id: 'bad-kind', name: 'x', kind: 'Nope', uri: 'u', addedAt: 'a' }, null, 3]);
    expect(parseDocuments(raw)).toEqual([good]);
  });
});

describe('document file types', () => {
  it('reads the type from a file name or a web data link', () => {
    expect(documentMimeType('file:///documents/a.pdf')).toBe('application/pdf');
    expect(documentMimeType('file:///documents/a.HEIC')).toBe('image/heic');
    expect(documentMimeType('data:image/png;base64,AAAA')).toBe('image/png');
    expect(documentMimeType('file:///documents/a.xyz')).toBe('application/octet-stream');
  });

  it('knows a PDF from its type', () => {
    expect(isPdf('file:///documents/a.pdf')).toBe(true);
    expect(isPdf('data:application/pdf;base64,AAAA')).toBe(true);
    expect(isPdf('file:///documents/a.jpg')).toBe(false);
  });
});
