/**
 * The Gmail search and the message filters, ported from gmail_service.dart. Pure
 * functions with no network, so they can be tested directly.
 */

/** Sender domains that send bank alerts. `bank.in` is RBI's domain for Indian banks. */
const BASE_QUERY =
  'from:(bank.in OR sbicard.com OR americanexpress.com OR citigroup.com OR hdfcbank.com OR hdfcbank.net OR ' +
  'netbanking.hdfcbank.com OR icicibank.com OR sbi.co.in OR axisbank.com OR kotak.com OR yesbank.in OR ' +
  'idbibank.com OR idbi.co.in OR hsbc.co.in OR sc.com OR canarabank.com) ' +
  '(debited OR credited OR transaction OR spent OR withdrawn OR "used for" OR "payment to" OR "fund transfer" OR ' +
  'added OR received OR NEFT OR IMPS OR RTGS OR UPI OR "debit alert" OR "credit alert") ' +
  // The notices isSkippedSubject drops. Leaving them out here saves reading them.
  '-subject:(otp OR "one time password" OR unsuccessful OR login OR "new device" OR password OR "not done by you")';

/** 1 April of the financial year [now] falls in. India's financial year runs from April to March. */
export function financialYearStart(now: Date): Date {
  const year = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1;
  return new Date(year, 3, 1);
}

/** Gmail reads a plain date as midnight in US Pacific time. Seconds mean the same moment everywhere. */
function seconds(d: Date): number {
  return Math.floor(d.getTime() / 1000);
}

/** The query for one calendar day, or for the financial year so far when [day] is null. */
export function buildGmailQuery(day: Date | null, now: Date = new Date()): string {
  if (day === null) return `${BASE_QUERY} after:${seconds(financialYearStart(now))} in:anywhere`;
  const start = new Date(day.getFullYear(), day.getMonth(), day.getDate());
  const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 1);
  return `${BASE_QUERY} after:${seconds(start)} before:${seconds(end)} in:anywhere`;
}

/** OTP, security and failure notices share the senders but are not transactions. */
const SKIP_SUBJECT_WORDS = ['otp', 'one time password', 'unsuccessful', 'login', 'new device', 'password', 'not done by you'];

/** Words that mark a real transaction. The subject is checked first, then the body. */
const KEEP_WORDS = ['transaction', 'debited', 'credited', 'transfer', 'payment', 'spent', 'used for', 'added', 'received', 'neft', 'imps', 'rtgs', 'upi'];

/** True when the subject is an OTP or security notice, which is never imported. */
export function isSkippedSubject(subject: string): boolean {
  const s = subject.toLowerCase();
  return SKIP_SUBJECT_WORDS.some((w) => s.includes(w));
}

/** True when the subject, or else the body, reads like a transaction alert. */
export function looksTransactional(subject: string, body: string): boolean {
  const s = subject.toLowerCase();
  const b = body.toLowerCase();
  return KEEP_WORDS.some((w) => s.includes(w)) || KEEP_WORDS.some((w) => b.includes(w));
}

/** Decodes Gmail's URL-safe base64 into a string. Returns '' when the data is not valid. */
export function decodeBase64Url(data: string): string {
  try {
    const std = data.replace(/-/g, '+').replace(/_/g, '/');
    // Gmail drops the trailing '=' padding, so add back enough to reach a multiple of 4.
    const padded = std + '='.repeat((4 - (std.length % 4)) % 4);
    const binary = atob(padded);
    // Decode the UTF-8 bytes of the binary string.
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    return new TextDecoder('utf-8').decode(bytes);
  } catch {
    return '';
  }
}

export interface GmailPart {
  mimeType?: string;
  body?: { data?: string | null };
  parts?: GmailPart[];
}

/** The first part of the given type, searching nested parts, or null. */
function findPart(part: GmailPart, mimeType: string): string | null {
  if ((part.mimeType ?? '') === mimeType && part.body?.data) {
    return decodeBase64Url(part.body.data);
  }
  for (const child of part.parts ?? []) {
    const found = findPart(child, mimeType);
    if (found !== null) return found;
  }
  return null;
}

/** The plain text of a message, falling back to HTML, then the snippet. */
export function extractBody(payload: GmailPart | undefined, snippet: string | undefined): string {
  if (!payload) return snippet ?? '';
  return findPart(payload, 'text/plain') ?? findPart(payload, 'text/html') ?? snippet ?? '';
}

/** A header's value by name, compared without case. */
export function header(headers: readonly { name?: string | null; value?: string | null }[] | undefined, name: string): string | null {
  const wanted = name.toLowerCase();
  for (const h of headers ?? []) {
    if ((h.name ?? '').toLowerCase() === wanted) return h.value ?? null;
  }
  return null;
}
