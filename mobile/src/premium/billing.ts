import { CHECKOUT_AVAILABLE, openCheckout } from '@/premium/checkout';

export { CHECKOUT_AVAILABLE };

export type PlanId = 'monthly' | 'yearly';

/** Shown on the upgrade card. The server sets the real charge (see website/lib/server/razorpay.ts). */
export const PLAN_NAME: Record<PlanId, string> = { monthly: '30-day pass', yearly: '365-day pass' };
export const PLAN_PRICE: Record<PlanId, string> = { monthly: '₹199 for 30 days', yearly: '₹1,499 for 365 days' };

export interface PremiumStatus {
  premium: boolean;
  plan: PlanId | null;
  expiresAt: Date | null;
}

export class BillingError extends Error {}

interface OrderResponse {
  orderId: string;
  amount: number;
  currency: string;
  keyId: string;
}

interface VerifyResponse {
  premium: boolean;
  expiresAt: string | null;
}

interface StatusResponse {
  premium: boolean;
  plan: PlanId | null;
  expiresAt: string | null;
}

async function call<T>(baseUrl: string, token: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(`${baseUrl}${path}`, {
    method: body === undefined ? 'GET' : 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = (await res.json().catch(() => ({}))) as { error?: unknown } & T;
  if (!res.ok) {
    throw new BillingError(typeof data.error === 'string' ? data.error : `Request failed (${res.status}).`);
  }
  return data;
}

/** This user's premium state, from the server. */
export async function fetchPremiumStatus(baseUrl: string, token: string): Promise<PremiumStatus> {
  const data = await call<StatusResponse>(baseUrl, token, '/api/razorpay/status');
  return {
    premium: data.premium,
    plan: data.plan,
    expiresAt: data.expiresAt ? new Date(data.expiresAt) : null,
  };
}

/**
 * Buys a plan: the server makes the order, the payment window takes the money,
 * and the server checks the signature and grants premium. Resolves null if the
 * user closes the payment window before paying.
 */
export async function buyPremium(opts: {
  baseUrl: string;
  token: string;
  plan: PlanId;
  email: string | null;
  /** One key per purchase attempt, so a double tap makes one order. */
  idempotencyKey: string;
}): Promise<PremiumStatus | null> {
  if (!CHECKOUT_AVAILABLE) throw new BillingError('Checkout is not available in this build.');

  const order = await call<OrderResponse>(opts.baseUrl, opts.token, '/api/razorpay/order', {
    plan: opts.plan,
    idempotencyKey: opts.idempotencyKey,
  });

  const paid = await openCheckout({
    keyId: order.keyId,
    orderId: order.orderId,
    amount: order.amount,
    currency: order.currency,
    description: PLAN_NAME[opts.plan],
    email: opts.email,
  });
  if (!paid) return null;

  const verified = await call<VerifyResponse>(opts.baseUrl, opts.token, '/api/razorpay/verify', {
    orderId: paid.orderId,
    paymentId: paid.paymentId,
    signature: paid.signature,
  });
  if (!verified.premium) throw new BillingError('The payment could not be confirmed. Contact support if money was taken.');

  return {
    premium: true,
    plan: opts.plan,
    expiresAt: verified.expiresAt ? new Date(verified.expiresAt) : null,
  };
}
