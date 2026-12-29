import { buildGmailQuery, extractBody, header, isSkippedSubject, looksTransactional, type GmailPart } from './query';

/**
 * Finds and reads bank-alert emails with the Gmail REST API and a read-only
 * access token. Ported from gmail_service.dart. read.ts decides how fast.
 */

const API = 'https://gmail.googleapis.com/gmail/v1/users/me/messages';
/** The most ids Gmail lists in one page. */
const PAGE_SIZE = 500;

export interface GmailBankEmail {
  id: string;
  subject: string;
  body: string;
  /** The sender, e.g. "Alerts <alerts@hdfcbank.net>". Used to name the bank. */
  from: string;
  /** The Date header as the bank wrote it. */
  date: string;
  /** When Gmail received the message, in epoch milliseconds, or null. */
  internalDate: string | null;
}

/** Thrown when Gmail refuses the token, so the screen can ask the user to connect again. */
export class GmailAuthError extends Error {
  constructor(status: number) {
    super(`Gmail refused the request (${status}). Connect Gmail again.`);
    this.name = 'GmailAuthError';
  }
}

/** Thrown when Gmail asks for a slower pace or is down for a moment. The same request can work later. */
export class GmailBusyError extends Error {
  constructor() {
    super('Gmail is busy. Wait a minute, then try again.');
    this.name = 'GmailBusyError';
  }
}

interface GmailMessage {
  id: string;
  internalDate?: string;
  snippet?: string;
  payload?: GmailPart & { headers?: { name?: string | null; value?: string | null }[] };
}

/** Gmail sends 403 both for "no access" and for "too fast". Only the reason in the body tells them apart. */
async function isRateLimit(res: Response): Promise<boolean> {
  try {
    return /rateLimitExceeded|RESOURCE_EXHAUSTED/i.test(JSON.stringify(await res.json()));
  } catch {
    return false;
  }
}

/** The JSON at [url], or null when the message no longer exists. */
async function getJson<T>(url: string, token: string, fetchImpl: typeof fetch): Promise<T | null> {
  const res = await fetchImpl(url, { headers: { Authorization: `Bearer ${token}` } });
  if (res.ok) return (await res.json()) as T;
  if (res.status === 404) return null;
  if (res.status === 429 || res.status >= 500 || (res.status === 403 && (await isRateLimit(res)))) throw new GmailBusyError();
  if (res.status === 401 || res.status === 403) throw new GmailAuthError(res.status);
  throw new Error(`Gmail request failed (${res.status})`);
}

/** The ids of the bank emails for [day], or for the financial year so far when null. Newest first. */
export async function listBankEmailIds(token: string, day: Date | null, fetchImpl: typeof fetch = fetch): Promise<string[]> {
  const base = `${API}?q=${encodeURIComponent(buildGmailQuery(day))}&maxResults=${PAGE_SIZE}`;
  const ids: string[] = [];
  let page: string | undefined;
  do {
    const url = page ? `${base}&pageToken=${encodeURIComponent(page)}` : base;
    const list = await getJson<{ messages?: { id: string }[]; nextPageToken?: string }>(url, token, fetchImpl);
    ids.push(...(list?.messages ?? []).map((m) => m.id));
    page = list?.nextPageToken;
  } while (page);
  return ids;
}

/** One email, or null when it is gone or does not read like a transaction. OTP and login notices are left out. */
export async function fetchBankEmail(token: string, id: string, fetchImpl: typeof fetch = fetch): Promise<GmailBankEmail | null> {
  const full = await getJson<GmailMessage>(`${API}/${id}?format=full`, token, fetchImpl);
  if (!full) return null;
  const subject = header(full.payload?.headers, 'Subject') ?? '';
  const body = extractBody(full.payload, full.snippet);
  if (isSkippedSubject(subject) || !looksTransactional(subject, body)) return null;
  return {
    id: full.id,
    subject,
    body,
    from: header(full.payload?.headers, 'From') ?? '',
    date: header(full.payload?.headers, 'Date') ?? '',
    internalDate: full.internalDate ?? null,
  };
}
