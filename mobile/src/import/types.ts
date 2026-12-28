/**
 * One transaction read from a bank message, email or statement, before it is
 * saved. Ported from the Flutter app's ParsedTransaction. Amounts are rupees
 * here, as the parsers produce them; the intake converts to paise.
 */
export interface ParsedTransaction {
  amount: number;
  type: 'expense' | 'income';
  merchant: string | null;
  date: Date;
  accountNumber: string | null;
  availableBalance: number | null;
  bankName: string;
  /** Deterministic key. The import dedups on it, so the same row never saves twice. */
  emailId: string;
  memo?: string | null;
  accountType?: 'bank' | 'credit_card' | null;
  upiRef?: string | null;
  upiVpa?: string | null;
  category?: string | null;
  instrumentType?: string | null;
  isRecurring?: boolean;
  currency?: string;
}

/** A short, stable hash of a string, for dedup keys. Not cryptographic. */
export function hashKey(s: string): string {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}

/** Parses a number that may carry thousands separators; null when it is not a number. */
export function toNum(s: string | null | undefined): number | null {
  if (s === null || s === undefined) return null;
  const n = Number(s.replace(/,/g, '').trim());
  return s.trim() === '' || Number.isNaN(n) ? null : n;
}

/** Title-cases a merchant name: "BADVEETI" → "Badveeti". */
export function cleanName(raw: string): string {
  return raw
    .trim()
    .replace(/\s+/g, ' ')
    .split(' ')
    .map((w) => (w === '' ? '' : w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()))
    .join(' ')
    .trim();
}
