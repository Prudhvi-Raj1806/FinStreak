/** Pure rules for payments, kept apart from the database code so they can be tested. */

/** A checkout key the app makes per purchase attempt. Stops a double tap making two orders. */
export function isValidIdempotencyKey(value: unknown): value is string {
  return typeof value === "string" && /^[A-Za-z0-9_-]{8,64}$/.test(value);
}

/** Whether a key's order is still within its reuse window. */
export function isFreshAttempt(createdAtMs: number, now: number, windowMs: number): boolean {
  return now - createdAtMs < windowMs;
}

/**
 * A refund removes premium only when it refunds the payment that currently
 * grants it. Refunding an older payment must not cancel a newer one.
 */
export function shouldRevokeOnRefund(lastPaymentId: unknown, refundedPaymentId: string): boolean {
  return typeof lastPaymentId === "string" && lastPaymentId === refundedPaymentId;
}
