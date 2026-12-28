// The UMD build loads in both Jest and Metro. The 4.x and 5.x builds are ES modules only.
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.js';

/**
 * Reads the text lines of a PDF, top to bottom, for the statement parsers.
 * It replaces the Syncfusion extractTextLines() call in the APK. Items that sit
 * on the same baseline form one line, and wide gaps between items become spaces.
 */

/** Thrown when the PDF is encrypted and no password, or the wrong one, was given. */
export class PdfPasswordRequiredError extends Error {
  constructor() {
    super('This statement is password-protected.');
    this.name = 'PdfPasswordRequiredError';
  }
}

interface PdfTextItem {
  str: string;
  transform: number[];
  width: number;
  hasEOL?: boolean;
}

function isTextItem(item: unknown): item is PdfTextItem {
  return typeof item === 'object' && item !== null && 'str' in item && 'transform' in item;
}

/** Groups one page's text items into lines, top to bottom. */
export function linesFromItems(items: PdfTextItem[]): string[] {
  // Rows are keyed by the baseline (the y coordinate), rounded so near-equal baselines join.
  const rows = new Map<number, PdfTextItem[]>();
  for (const it of items) {
    if (it.str === '') continue;
    const y = Math.round(it.transform[5]);
    const row = rows.get(y) ?? [];
    row.push(it);
    rows.set(y, row);
  }

  const ys = [...rows.keys()].sort((a, b) => b - a); // PDF y grows upward, so read from the top down
  return ys.map((y) => {
    const row = rows.get(y)!.sort((a, b) => a.transform[4] - b.transform[4]);
    let line = '';
    let prevEnd: number | null = null;
    for (const it of row) {
      const x = it.transform[4];
      // A gap wider than about a character means a separate column, so put in a space.
      if (prevEnd !== null && x - prevEnd > 1) line += ' ';
      line += it.str;
      prevEnd = x + it.width;
    }
    return line.replace(/\s+$/, '');
  });
}

/** All text lines of the PDF, in page order. */
export async function extractPdfLines(bytes: Uint8Array, password?: string): Promise<string[]> {
  let doc;
  try {
    doc = await getDocument({
      data: bytes,
      password,
      isEvalSupported: false,
      useSystemFonts: false,
    }).promise;
  } catch (e) {
    const name = (e as { name?: string })?.name;
    if (name === 'PasswordException') throw new PdfPasswordRequiredError();
    throw e;
  }

  try {
    const lines: string[] = [];
    for (let p = 1; p <= doc.numPages; p++) {
      const page = await doc.getPage(p);
      const content = await page.getTextContent();
      // pdf.js also returns marked-content entries with no text. Keep only the text items.
      const items = content.items.filter(isTextItem) as PdfTextItem[];
      lines.push(...linesFromItems(items));
    }
    return lines;
  } finally {
    await doc.destroy();
  }
}
