/**
 * Razorpay Checkout in the browser (the website, and any web build). The phone
 * build uses checkout.native.ts instead.
 */

export interface CheckoutOptions {
  keyId: string;
  orderId: string;
  /** Amount in paise. */
  amount: number;
  currency: string;
  description: string;
  email?: string | null;
}

export interface CheckoutResult {
  paymentId: string;
  orderId: string;
  signature: string;
}

const SCRIPT_URL = 'https://checkout.razorpay.com/v1/checkout.js';

interface RazorpayResponse {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
}

interface RazorpayInstance {
  open(): void;
  on(event: 'payment.failed', handler: (failure: { error?: { description?: string } }) => void): void;
}

type RazorpayConstructor = new (options: Record<string, unknown>) => RazorpayInstance;

let scriptLoad: Promise<void> | null = null;

/** Loads Razorpay's checkout script once per page. */
function loadScript(): Promise<void> {
  if (!scriptLoad) {
    scriptLoad = new Promise<void>((resolve, reject) => {
      const script = document.createElement('script');
      script.src = SCRIPT_URL;
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () => {
        scriptLoad = null;
        reject(new Error('Could not load the payment window. Check your connection and try again.'));
      };
      document.body.appendChild(script);
    });
  }
  return scriptLoad;
}

/** Opens the payment window. Resolves with the payment, or null if the user closes it. */
export async function openCheckout(opts: CheckoutOptions): Promise<CheckoutResult | null> {
  await loadScript();
  const Razorpay = (window as unknown as { Razorpay?: RazorpayConstructor }).Razorpay;
  if (!Razorpay) throw new Error('The payment window did not load. Try again.');

  return new Promise<CheckoutResult | null>((resolve, reject) => {
    const instance = new Razorpay({
      key: opts.keyId,
      order_id: opts.orderId,
      amount: opts.amount,
      currency: opts.currency,
      name: 'FinStreak',
      description: opts.description,
      prefill: opts.email ? { email: opts.email } : {},
      theme: { color: '#2E7D32' },
      handler: (r: RazorpayResponse) =>
        resolve({ paymentId: r.razorpay_payment_id, orderId: r.razorpay_order_id, signature: r.razorpay_signature }),
      modal: { ondismiss: () => resolve(null) },
    });
    instance.on('payment.failed', (failure) => {
      reject(new Error(failure.error?.description ?? 'The payment did not go through.'));
    });
    instance.open();
  });
}
