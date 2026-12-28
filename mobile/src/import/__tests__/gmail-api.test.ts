import { fetchBankEmails, GmailAuthError } from '../gmail/api';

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

describe('fetchBankEmails', () => {
  it('lists the messages, reads each one, and keeps only transaction alerts', async () => {
    const fetchImpl = jest.fn(async (url: string) => {
      if (url.includes('/messages?q=')) return json({ messages: [{ id: 'a' }, { id: 'b' }] });
      if (url.endsWith('/a?format=full')) return json(MESSAGE('a', 'Account update', 'Rs.500 has been debited from your account'));
      if (url.endsWith('/b?format=full')) return json(MESSAGE('b', 'Your OTP is 123456', 'Do not share this OTP'));
      return json({}, 404);
    });

    const emails = await fetchBankEmails('token-1', null, fetchImpl as unknown as typeof fetch);

    expect(emails).toHaveLength(1);
    expect(emails[0]).toMatchObject({
      id: 'a',
      subject: 'Account update',
      from: 'Alerts <alerts@hdfcbank.net>',
      date: 'Tue, 26 May 2026 10:00:00 +0530',
      internalDate: '1780000000000',
    });
    expect(emails[0].body).toContain('debited');
  });

  it('sends the bearer token and the query', async () => {
    const fetchImpl = jest.fn(async () => json({ messages: [] }));
    await fetchBankEmails('token-xyz', new Date(2026, 4, 9), fetchImpl as unknown as typeof fetch);
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, { headers: Record<string, string> }];
    expect(url).toContain('maxResults=25');
    expect(decodeURIComponent(url)).toContain('after:2026/05/09 before:2026/05/10');
    expect(init.headers.Authorization).toBe('Bearer token-xyz');
  });

  it('throws GmailAuthError when Gmail refuses the token, so the user can connect again', async () => {
    const fetchImpl = jest.fn(async () => json({}, 401));
    await expect(fetchBankEmails('expired', null, fetchImpl as unknown as typeof fetch)).rejects.toBeInstanceOf(GmailAuthError);
  });
});
