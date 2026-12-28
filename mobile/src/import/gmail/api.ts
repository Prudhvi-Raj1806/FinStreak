import { buildGmailQuery, extractBody, header, isSkippedSubject, looksTransactional, MAX_RESULTS, type GmailPart } from './query';

/**
 * Reads bank-alert emails from the Gmail REST API with a read-only access token.
 * Ported from gmail_service.dart's fetchBankEmails.
 */

const API = 'https://gmail.googleapis.com/gmail/v1/users/me/messages';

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

interface GmailMessage {
  id: string;
  internalDate?: string;
  snippet?: string;
  payload?: GmailPart & { headers?: { name?: string | null; value?: string | null }[] };
}

async function getJson<T>(url: string, token: string, fetchImpl: typeof fetch): Promise<T> {
  const res = await fetchImpl(url, { headers: { Authorization: `Bearer ${token}` } });
  if (res.status === 401 || res.status === 403) throw new GmailAuthError(res.status);
  if (!res.ok) throw new Error(`Gmail request failed (${res.status})`);
  return (await res.json()) as T;
}

/**
 * The bank emails for [day] (or the last 90 days when null), filtered to the ones
 * that read like a transaction. OTP and login notices are left out.
 */
export async function fetchBankEmails(token: string, day: Date | null, fetchImpl: typeof fetch = fetch): Promise<GmailBankEmail[]> {
  const q = encodeURIComponent(buildGmailQuery(day));
  const list = await getJson<{ messages?: { id: string }[] }>(`${API}?q=${q}&maxResults=${MAX_RESULTS}`, token, fetchImpl);

  const out: GmailBankEmail[] = [];
  for (const ref of list.messages ?? []) {
    const full = await getJson<GmailMessage>(`${API}/${ref.id}?format=full`, token, fetchImpl);
    const subject = header(full.payload?.headers, 'Subject') ?? '';
    const body = extractBody(full.payload, full.snippet);

    if (isSkippedSubject(subject)) continue;
    if (!looksTransactional(subject, body)) continue;

    out.push({
      id: full.id,
      subject,
      body,
      from: header(full.payload?.headers, 'From') ?? '',
      date: header(full.payload?.headers, 'Date') ?? '',
      internalDate: full.internalDate ?? null,
    });
  }
  return out;
}
