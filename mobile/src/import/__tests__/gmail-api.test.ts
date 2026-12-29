import { fetchBankEmail, GmailAuthError, GmailBusyError, listBankEmailIds } from '../gmail/api';
import { forgetReadEmails, minutesLeft, readBankTransactions } from '../gmail/read';

function encode(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  bytes.forEach((b) => (binary += String.fromCharCode(b)));
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function json(body: unknown, status = 200): Response {
  return { ok: status >= 200 && status < 300, status, json: async () => body } as unknown as Response;
}

const MESSAGE = (id: string, subject: string, text: string) => ({
  id,
  internalDate: '1780000000000',
  payload: {
    mimeType: 'multipart/alternative',
    headers: [
      { name: 'Subject', value: subject },
      { name: 'From', value: 'Alerts <alerts@hdfcbank.net>' },
      { name: 'Date', value: 'Tue, 26 May 2026 10:00:00 +0530' },
    ],
    parts: [{ mimeType: 'text/plain', body: { data: encode(text) } }],
  },
});

const ALERT = (n: number) =>
  `Dear Customer, Rs.${n}.00 has been debited from account 1234 to VPA shop${n}@okaxis SHOP ${n} on 26-05-26. Your UPI transaction reference number is ${600000000000 + n}.`;

/** A stand-in for Gmail with [count] bank emails, and a clock that moves only when the reader waits. */
function gmail(count: number, answer: (id: string) => Response | null = () => null) {
  let clock = 1_800_000_000_000;
  const reads: { id: string; at: number }[] = [];
  const ids = Array.from({ length: count }, (_, i) => `m${i + 1}`);
  const fetchImpl = jest.fn(async (url: string) => {
    if (url.includes('/messages?q=')) {
      const from = Number(/pageToken=(\d+)/.exec(url)?.[1] ?? 0);
      const size = Number(/maxResults=(\d+)/.exec(url)![1]);
      const more = from + size < count ? { nextPageToken: String(from + size) } : {};
      return json({ messages: ids.slice(from, from + size).map((id) => ({ id })), ...more });
    }
    const id = /messages\/(\w+)\?/.exec(url)![1];
    reads.push({ id, at: clock });
    return answer(id) ?? json(MESSAGE(id, 'Account update', ALERT(Number(id.slice(1)))));
  });
  return {
    reads,
    fetchImpl: fetchImpl as unknown as typeof fetch,
    now: () => clock,
    wait: async (ms: number) => {
      clock += ms;
    },
  };
}

beforeEach(() => forgetReadEmails());
let hour = 0;
/** Starts each test an hour later, so the emails of one do not count towards the limit of the next. */
function fresh(count: number, answer?: (id: string) => Response | null) {
  const g = gmail(count, answer);
  void g.wait(++hour * 3_600_000);
  return g;
}

describe('one Gmail request', () => {
  it('sends the bearer token and the query', async () => {
    const fetchImpl = jest.fn(async () => json({ messages: [] }));
    await listBankEmailIds('token-xyz', new Date(2026, 4, 9), fetchImpl as unknown as typeof fetch);
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, { headers: Record<string, string> }];
    expect(decodeURIComponent(url)).toContain(`after:${new Date(2026, 4, 9).getTime() / 1000}`);
    expect(init.headers.Authorization).toBe('Bearer token-xyz');
  });

  it('keeps transaction alerts and drops OTP notices and deleted emails', async () => {
    const get = (res: Response) => fetchBankEmail('t', 'a', (async () => res) as unknown as typeof fetch);
    expect(await get(json(MESSAGE('a', 'Account update', 'Rs.500 has been debited from your account')))).toMatchObject({
      id: 'a',
      subject: 'Account update',
      from: 'Alerts <alerts@hdfcbank.net>',
      internalDate: '1780000000000',
    });
    expect(await get(json(MESSAGE('a', 'Your OTP is 123456', 'Rs.500 debited')))).toBeNull();
    expect(await get(json({}, 404))).toBeNull();
  });

  it('tells a refused token from a request to slow down', async () => {
    const get = (res: Response) => fetchBankEmail('t', 'a', (async () => res) as unknown as typeof fetch);
    await expect(get(json({}, 401))).rejects.toBeInstanceOf(GmailAuthError);
    await expect(get(json({ error: { errors: [{ reason: 'insufficientPermissions' }] } }, 403))).rejects.toBeInstanceOf(GmailAuthError);
    await expect(get(json({ error: { errors: [{ reason: 'userRateLimitExceeded' }] } }, 403))).rejects.toBeInstanceOf(GmailBusyError);
    await expect(get(json({}, 429))).rejects.toBeInstanceOf(GmailBusyError);
  });
});

describe('readBankTransactions', () => {
  it('reads every page, not only the first 25 emails, and stays under 100 a minute', async () => {
    const g = fresh(620);
    const progress: number[] = [];
    const out = await readBankTransactions('t', null, { ...g, onProgress: (done) => progress.push(done) });
    expect(out.complete).toBe(true);
    expect(out.transactions).toHaveLength(620);
    expect(out.transactions[0].emailId).toBe('m1');
    expect(progress[0]).toBe(0);
    expect(progress[progress.length - 1]).toBe(620);
    for (const r of g.reads) {
      expect(g.reads.filter((x) => x.at >= r.at && x.at < r.at + 60_000).length).toBeLessThan(100);
    }
  });

  it('does not read emails that are already saved', async () => {
    const g = fresh(3);
    const out = await readBankTransactions('t', null, { ...g, saved: new Set(['m1', 'm3']) });
    expect(g.reads.map((r) => r.id)).toEqual(['m2']);
    expect(out.transactions).toHaveLength(1);
  });

  it('stops when asked, keeps what it found, and goes on from there next time', async () => {
    const g = fresh(60);
    let done = 0;
    const first = await readBankTransactions('t', null, { ...g, onProgress: (d) => (done = d), stopped: () => done >= 20 });
    expect(first.complete).toBe(false);
    expect(first.transactions.length).toBeGreaterThanOrEqual(20);
    const readOnce = g.reads.length;
    expect(readOnce).toBeLessThan(60);
    const second = await readBankTransactions('t', null, g);
    expect(second.complete).toBe(true);
    expect(second.transactions).toHaveLength(60);
    expect(new Set(g.reads.map((r) => r.id)).size).toBe(60);
    expect(g.reads.length).toBeLessThanOrEqual(65);
  });

  it('waits and tries again when Gmail asks it to slow down', async () => {
    let refusals = 2;
    const g = fresh(1, () => (refusals-- > 0 ? json({}, 429) : null));
    const out = await readBankTransactions('t', null, g);
    expect(out.transactions).toHaveLength(1);
    expect(g.reads).toHaveLength(3);
  });

  it('gives up on a refused token at once, and on a busy Gmail after a few tries', async () => {
    const refused = fresh(1, () => json({}, 401));
    await expect(readBankTransactions('t', null, refused)).rejects.toBeInstanceOf(GmailAuthError);
    expect(refused.reads).toHaveLength(1);
    const busy = fresh(1, () => json({}, 503));
    await expect(readBankTransactions('t', null, busy)).rejects.toBeInstanceOf(GmailBusyError);
    expect(busy.reads).toHaveLength(6);
  });

  it('shows a time only when there is a wait', () => {
    expect(minutesLeft(90)).toBe(0);
    expect(minutesLeft(91)).toBe(2);
    expect(minutesLeft(640)).toBe(8);
  });
});
