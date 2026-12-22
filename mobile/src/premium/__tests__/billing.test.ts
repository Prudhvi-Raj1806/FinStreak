import { BillingError, buyPremium, fetchPremiumStatus } from '@/premium/billing';
import { openCheckout } from '@/premium/checkout';

jest.mock('@/premium/checkout', () => ({ openCheckout: jest.fn() }));

const mockedOpen = openCheckout as jest.MockedFunction<typeof openCheckout>;
const BASE = 'https://example.test';
const TOKEN = 'token-1';
const fetchMock = () => globalThis.fetch as unknown as jest.Mock;

function respond(body: unknown, status = 200): Promise<Response> {
  return Promise.resolve({ ok: status >= 200 && status < 300, status, json: () => Promise.resolve(body) } as Response);
}

beforeEach(() => {
  mockedOpen.mockReset();
  globalThis.fetch = jest.fn() as unknown as typeof fetch;
});

describe('fetchPremiumStatus', () => {
  it('reads premium state from the status route with the sign-in token', async () => {
    fetchMock().mockReturnValueOnce(respond({ premium: true, plan: 'yearly', expiresAt: '2027-12-01T00:00:00.000Z' }));

    const status = await fetchPremiumStatus(BASE, TOKEN);

    expect(fetchMock()).toHaveBeenCalledWith(
      `${BASE}/api/razorpay/status`,
      expect.objectContaining({ headers: { Authorization: `Bearer ${TOKEN}` } }),
    );
    expect(status).toEqual({ premium: true, plan: 'yearly', expiresAt: new Date('2027-12-01T00:00:00.000Z') });
  });
});

describe('buyPremium', () => {
  const base = { baseUrl: BASE, token: TOKEN, email: 'a@example.test' };

  it('creates an order, takes the payment, then verifies it on the server', async () => {
    fetchMock()
      .mockReturnValueOnce(respond({ orderId: 'order_1', amount: 19900, currency: 'INR', keyId: 'rzp_test_x' }))
      .mockReturnValueOnce(respond({ premium: true, expiresAt: '2027-01-17T00:00:00.000Z' }));
    mockedOpen.mockResolvedValueOnce({ paymentId: 'pay_1', orderId: 'order_1', signature: 'sig_1' });

    const result = await buyPremium({ ...base, plan: 'monthly', idempotencyKey: 'attempt-key-1' });

    expect(fetchMock().mock.calls[0][0]).toBe(`${BASE}/api/razorpay/order`);
    expect(JSON.parse(fetchMock().mock.calls[0][1].body)).toEqual({ plan: 'monthly', idempotencyKey: 'attempt-key-1' });
    expect(mockedOpen).toHaveBeenCalledWith(
      expect.objectContaining({ keyId: 'rzp_test_x', orderId: 'order_1', amount: 19900, currency: 'INR', email: base.email }),
    );
    expect(fetchMock().mock.calls[1][0]).toBe(`${BASE}/api/razorpay/verify`);
    expect(JSON.parse(fetchMock().mock.calls[1][1].body)).toEqual({ orderId: 'order_1', paymentId: 'pay_1', signature: 'sig_1' });
    expect(result).toEqual({ premium: true, plan: 'monthly', expiresAt: new Date('2027-01-17T00:00:00.000Z') });
  });

  it('returns null and does not verify when the user closes the payment window', async () => {
    fetchMock().mockReturnValueOnce(respond({ orderId: 'order_2', amount: 149900, currency: 'INR', keyId: 'rzp_test_x' }));
    mockedOpen.mockResolvedValueOnce(null);

    const result = await buyPremium({ ...base, plan: 'yearly', idempotencyKey: 'attempt-key-1' });

    expect(result).toBeNull();
    expect(fetchMock()).toHaveBeenCalledTimes(1);
  });

  it('stops with the server message when the order cannot be made', async () => {
    fetchMock().mockImplementation(() => respond({ error: 'Could not start payment' }, 502));

    await expect(buyPremium({ ...base, plan: 'monthly', idempotencyKey: 'attempt-key-1' })).rejects.toThrow(BillingError);
    await expect(buyPremium({ ...base, plan: 'monthly', idempotencyKey: 'attempt-key-1' })).rejects.toThrow('Could not start payment');
    expect(mockedOpen).not.toHaveBeenCalled();
  });

  it('does not report success when the server cannot confirm the payment', async () => {
    fetchMock()
      .mockReturnValueOnce(respond({ orderId: 'order_3', amount: 19900, currency: 'INR', keyId: 'rzp_test_x' }))
      .mockReturnValueOnce(respond({ error: 'Payment could not be verified' }, 400));
    mockedOpen.mockResolvedValueOnce({ paymentId: 'pay_3', orderId: 'order_3', signature: 'bad' });

    await expect(buyPremium({ ...base, plan: 'monthly', idempotencyKey: 'attempt-key-1' })).rejects.toThrow('Payment could not be verified');
  });
});
