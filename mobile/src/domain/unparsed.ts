/**
 * A pasted bank text that looked like a transaction but could not be read
 * fully, kept so it can be entered by hand or dismissed.
 */
export interface UnparsedMessage {
  id: string;
  body: string;
  receivedAt: Date | null;
}

const AMOUNT = /(?:rs\.?|inr|₹)\s?\d/i;
const CODE = /otp|one[-\s]*time\s*(?:password|code|pin)|(?:verification|security|auth\w*)\s*code|pass\s?code|\bcvv|\b[a-z]{0,3}pin\b|do not (?:share|disclose)/i;

/**
 * Whether a pasted text is worth keeping for review: it must come from a bank,
 * carry an amount, and not be a one-time code or PIN message. Anything else is
 * dropped, so codes and promotions are never stored.
 */
export function isReviewable(body: string, bankSender: boolean): boolean {
  return bankSender && AMOUNT.test(body) && !CODE.test(body);
}

/** Masks long digit runs (account and card numbers) before a text is stored. */
export function maskNumbers(body: string): string {
  // Digit runs of six or more, allowing spaces, hyphens or dots between the digits.
  return body.replace(/\d(?:[ \-.\u00A0]?\d){5,}/g, 'XXXX');
}
