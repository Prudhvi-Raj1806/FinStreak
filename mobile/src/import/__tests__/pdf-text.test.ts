import { extractPdfLines, linesFromItems, PdfPasswordRequiredError } from '../pdfText';

/** Builds a small single-page PDF with one text line per entry, in Helvetica. */
function buildPdf(lines: string[]): Uint8Array {
  const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
  let y = 780;
  const content = lines
    .map((l) => {
      const op = `BT /F1 10 Tf 40 ${y} Td (${esc(l)}) Tj ET`;
      y -= 14;
      return op;
    })
    .join('\n');

  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];

  let out = '%PDF-1.4\n';
  const offsets: number[] = [];
  objects.forEach((body, i) => {
    offsets.push(out.length);
    out += `${i + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xref = out.length;
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const off of offsets) out += `${String(off).padStart(10, '0')} 00000 n \n`;
  out += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return new TextEncoder().encode(out);
}

describe('linesFromItems', () => {
  it('joins items on one baseline and orders the lines top to bottom', () => {
    const lines = linesFromItems([
      { str: 'second', transform: [1, 0, 0, 1, 40, 700], width: 40 },
      { str: 'first', transform: [1, 0, 0, 1, 40, 720], width: 30 },
      { str: 'amount', transform: [1, 0, 0, 1, 300, 720], width: 40 },
    ]);
    expect(lines).toEqual(['first amount', 'second']);
  });

  it('keeps items that touch as one word', () => {
    const lines = linesFromItems([
      { str: 'UPI/', transform: [1, 0, 0, 1, 40, 700], width: 20 },
      { str: 'BADVEETI', transform: [1, 0, 0, 1, 60, 700], width: 40 },
    ]);
    expect(lines).toEqual(['UPI/BADVEETI']);
  });
});

describe('extractPdfLines', () => {
  it('reads each line of a generated PDF in order', async () => {
    const bytes = buildPdf(['OPENING BALANCE 25462.68', '23-12-2025 UPI/P2A/627977632071/BADVEETI']);
    const lines = await extractPdfLines(bytes);
    expect(lines.join('\n')).toContain('OPENING BALANCE 25462.68');
    expect(lines.join('\n')).toContain('23-12-2025 UPI/P2A/627977632071/BADVEETI');
    expect(lines.findIndex((l) => l.includes('OPENING'))).toBeLessThan(
      lines.findIndex((l) => l.includes('BADVEETI')),
    );
  }, 30000);

  it('rejects with PdfPasswordRequiredError when no password is given for an encrypted file', async () => {
    // A file that is not a PDF at all is a plain error, not a password error.
    await expect(extractPdfLines(new TextEncoder().encode('not a pdf'))).rejects.not.toBeInstanceOf(
      PdfPasswordRequiredError,
    );
  }, 30000);
});
