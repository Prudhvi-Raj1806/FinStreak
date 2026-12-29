import RazorpayCheckout, { type RazorpayError } from 'react-native-razorpay';
import { forSystemScreen } from '@/auth/away';
import type { CheckoutOptions, CheckoutResult } from '@/premium/checkout';

/** Razorpay's native checkout on Android and iOS. Resolves null if the user closes it. */
export async function openCheckout(opts: CheckoutOptions): Promise<CheckoutResult | null> {
  try {
    const paid = await forSystemScreen(() =>
      RazorpayCheckout.open({
        key: opts.keyId,
        order_id: opts.orderId,
        amount: opts.amount,
        currency: opts.currency,
        name: 'FinStreak',
        description: opts.description,
        prefill: opts.email ? { email: opts.email } : {},
        theme: { color: '#2E7D32' },
      }),
    );
    return {
      paymentId: paid.razorpay_payment_id,
      orderId: paid.razorpay_order_id,
      signature: paid.razorpay_signature,
    };
  } catch (e) {
    // Code 0 is the user closing the checkout, which is not an error.
    if (isRazorpayError(e) && e.code === 0) return null;
    throw new Error(isRazorpayError(e) && e.description ? e.description : 'The payment did not go through.');
  }
}

function isRazorpayError(e: unknown): e is RazorpayError {
  return typeof e === 'object' && e !== null && 'code' in e;
}
