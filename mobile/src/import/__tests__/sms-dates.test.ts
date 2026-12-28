import { parseSms } from '../parsers/sms';

/** Received long after the date in the text, as when an old message is pasted. */
const RECEIVED = new Date(2030, 0, 1);
const dateOf = (text: string) =>
  parseSms({ body: `Rs.250.00 debited from HDFC Bank A/c XX1234 ${text} to SWIGGY. UPI Ref 636212345678`, sender: '', smsId: '', date: RECEIVED })?.date;

describe('the date in a bank message', () => {
  it.each([
    'on 28-12-26', 'on 28/12/26', 'on 28.12.26', 'on 28-12-2026', 'on 28/12/2026', 'on 2026-12-28', 'on 28-Dec-26',
    'on 28Dec26', 'on 28DEC2026', 'on 28 Dec 2026', 'on 28 December 2026', 'on 28-12-26 14:05:10', 'dt.28-12-26',
  ])('reads "%s"', (text) => {
    expect(dateOf(text)).toEqual(new Date(2026, 11, 28));
  });

  it('reads a one-digit day and month', () => {
    expect(dateOf('on 5/3/2026')).toEqual(new Date(2026, 2, 5));
  });

  it('uses the received date when the text has none, or not a real one', () => {
    expect(dateOf('')).toEqual(RECEIVED);
    expect(dateOf('on 45-13-26')).toEqual(RECEIVED);
    expect(dateOf('on 31-02-26')).toEqual(RECEIVED);
  });
});
