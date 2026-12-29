import { isReviewable, maskNumbers } from '../unparsed';

describe('isReviewable', () => {
  it('keeps a bank text with an amount', () => {
    expect(isReviewable('Rs 500 debited from your account', true)).toBe(true);
  });
  it('drops a text from a sender that is not a bank', () => {
    expect(isReviewable('Rs 500 debited', false)).toBe(false);
  });
  it('drops a text with no amount', () => {
    expect(isReviewable('Your account was debited', true)).toBe(false);
  });
  it('drops one-time codes and PINs, in each common wording', () => {
    expect(isReviewable('Rs 500 debited. OTP is 482910', true)).toBe(false);
    expect(isReviewable('Rs 500 debited. One time password 482910', true)).toBe(false);
    expect(isReviewable('Rs 500 debited. Verification code 482910', true)).toBe(false);
    expect(isReviewable('Rs 500 debited. Security code 482910', true)).toBe(false);
    expect(isReviewable('Rs 500 debited. Enter your PIN', true)).toBe(false);
    expect(isReviewable('Rs 500 debited. CVV 123', true)).toBe(false);
    expect(isReviewable('Rs 500 debited. Do not share this', true)).toBe(false);
  });
});

describe('maskNumbers', () => {
  it('masks long digit runs and keeps short amounts', () => {
    expect(maskNumbers('Card 4111111111111111 paid Rs 250')).toBe('Card XXXX paid Rs 250');
  });
  it('masks card numbers grouped with spaces or hyphens', () => {
    expect(maskNumbers('Card 4111 1111 1111 1111 paid Rs 250')).toBe('Card XXXX paid Rs 250');
    expect(maskNumbers('Acct 1234-5678-90 debited')).toBe('Acct XXXX debited');
  });
});
