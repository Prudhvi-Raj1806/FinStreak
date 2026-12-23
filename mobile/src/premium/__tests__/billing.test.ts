import { BillingError, PLAN_PRICE, buyPremium, fetchPremiumStatus } from '@/premium/billing';
import { openCheckout } from '@/premium/checkout';

let mockCheckoutAvailable = true;

jest.mock('@/premium/checkout', () => ({
  get CHECKOUT_AVAILABLE() { return mockCheckoutAvailable; },
  openCheckout: jest.fn(),
}));

const mockedOpen = openCheckout as jest.MockedFunction<typeof openCheckout>;
const BASE = 'https://example.test';
const TOKEN = 'token-1';
const fetchMock = () => globalThis.fetch as unknown as jest.Mock;

function respond(body: unknown, status = 200): Promise<Response> {
  return Promise.resolve({ ok: status >= 200 && status < 300, status, json: () => Promise.resolve(body) } as Response);
}

beforeEach(() => {
  mockCheckoutAvailable = true;
  mockedOpen.mockReset();
  globalThis.fetch = jest.fn() as unknown as typeof fetch;
});

describe('fetchPremiumStatus', () => {
  it('reads premium state from the status route with the sign-in token', async () => {
    mockCheckoutAvailable = false;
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

  it('blocks checkout before making any request when the adapter is disabled', async () => {
    mockCheckoutAvailable = false;
    await expect(buyPremium({ ...base, plan: 'monthly', idempotencyKey: 'attempt-key-1' })).rejects.toThrow('Checkout is not available');
    expect(fetchMock()).not.toHaveBeenCalled();
    expect(mockedOpen).not.toHaveBeenCalled();
  });

  it('labels both passes with their exact prices and durations', () => {
    expect(PLAN_PRICE).toEqual({ monthly: '₹199 for 30 days', yearly: '₹1,499 for 365 days' });
  });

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

  it('preserves the purchase key on a retry after checkout is closed', async () => {
    const order = { orderId: 'order_retry', amount: 19900, currency: 'INR', keyId: 'rzp_test_x' };
    fetchMock()
      .mockReturnValueOnce(respond(order))
      .mockReturnValueOnce(respond(order))
      .mockReturnValueOnce(respond({ premium: true, expiresAt: '2027-01-17T00:00:00.000Z' }));
    mockedOpen.mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ paymentId: 'pay_retry', orderId: order.orderId, signature: 'sig_retry' });
    const attempt = { ...base, plan: 'monthly' as const, idempotencyKey: 'attempt-retry' };

    expect(await buyPremium(attempt)).toBeNull();
    expect((await buyPremium(attempt))?.premium).toBe(true);
    const calls = fetchMock().mock.calls;
    expect(JSON.parse(calls[0][1].body)).toEqual(JSON.parse(calls[1][1].body));
    expect(JSON.parse(calls[1][1].body)).toEqual({ plan: 'monthly', idempotencyKey: 'attempt-retry' });
    expect(mockedOpen).toHaveBeenNthCalledWith(2, expect.objectContaining({ orderId: order.orderId }));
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
