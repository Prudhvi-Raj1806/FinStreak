import {
  buildGmailQuery,
  decodeBase64Url,
  extractBody,
  header,
  financialYearStart,
  isSkippedSubject,
  looksTransactional,
} from '../gmail/query';

/** Gmail's URL-safe base64, for a test string. */
function encode(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  bytes.forEach((b) => (binary += String.fromCharCode(b)));
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

describe('buildGmailQuery', () => {
  it('searches the financial year so far across all folders when no day is given', () => {
    const q = buildGmailQuery(null, new Date(2026, 11, 29));
    expect(q).toContain('from:(bank.in OR');
    expect(q.endsWith(`after:${new Date(2026, 3, 1).getTime() / 1000} in:anywhere`)).toBe(true);
  });

  it('starts the financial year on 1 April, so January to March belong to the year before', () => {
    expect(financialYearStart(new Date(2026, 3, 1))).toEqual(new Date(2026, 3, 1));
    expect(financialYearStart(new Date(2027, 2, 31, 23, 59))).toEqual(new Date(2026, 3, 1));
    expect(financialYearStart(new Date(2027, 0, 1))).toEqual(new Date(2026, 3, 1));
  });

  it("narrows to one calendar day by the phone's own clock, not US time", () => {
    const q = buildGmailQuery(new Date(2026, 4, 9));
    expect(q).toContain(`after:${new Date(2026, 4, 9).getTime() / 1000} before:${new Date(2026, 4, 10).getTime() / 1000} in:anywhere`);
  });
});

describe('subject and body filters', () => {
  it('skips OTP, login and fraud-report subjects', () => {
    expect(isSkippedSubject('Your OTP is 123456')).toBe(true);
    expect(isSkippedSubject('New device login')).toBe(true);
    expect(isSkippedSubject('Transaction not done by you?')).toBe(true);
    expect(isSkippedSubject('INR 500 debited')).toBe(false);
  });

  it('keeps a message whose subject or body reads like a transaction', () => {
    expect(looksTransactional('Account update', 'Rs.500 has been debited from your account')).toBe(true);
    expect(looksTransactional('Your monthly newsletter', 'Discover new offers this week')).toBe(false);
  });
});

describe('decodeBase64Url', () => {
  it('decodes text, including non-ASCII characters', () => {
    expect(decodeBase64Url(encode('Rs.500 debited — ₹ UPI'))).toBe('Rs.500 debited — ₹ UPI');
  });

  it('returns an empty string for data that is not base64', () => {
    expect(decodeBase64Url('!!!not base64!!!')).toBe('');
  });
});

describe('extractBody', () => {
  it('prefers the plain-text part over HTML, searching nested parts', () => {
    const payload = {
      mimeType: 'multipart/alternative',
      parts: [
        { mimeType: 'text/html', body: { data: encode('<b>html</b>') } },
        { mimeType: 'text/plain', body: { data: encode('plain text') } },
      ],
    };
    expect(extractBody(payload, 'snippet')).toBe('plain text');
  });

  it('falls back to HTML, then to the snippet', () => {
    expect(extractBody({ mimeType: 'text/html', body: { data: encode('<p>hi</p>') } }, 's')).toBe('<p>hi</p>');
    expect(extractBody({ mimeType: 'image/png', body: {} }, 'the snippet')).toBe('the snippet');
    expect(extractBody(undefined, 'only snippet')).toBe('only snippet');
  });
});

describe('header', () => {
  it('finds a header by name, ignoring case', () => {
    const headers = [
      { name: 'From', value: 'alerts@hdfcbank.net' },
      { name: 'Subject', value: 'Alert' },
    ];
    expect(header(headers, 'subject')).toBe('Alert');
    expect(header(headers, 'Date')).toBeNull();
    expect(header(undefined, 'From')).toBeNull();
  });
});
