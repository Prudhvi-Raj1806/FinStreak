// Store builds can read entitlements, but have no Razorpay purchase flow.
export const CHECKOUT_AVAILABLE = false;

export const openCheckout: typeof import('./checkout').openCheckout = async () => {
  throw new Error('Checkout is not available in this build.');
};
