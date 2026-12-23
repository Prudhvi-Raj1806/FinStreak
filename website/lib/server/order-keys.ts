import { createHash } from "node:crypto";
import { adminDb } from "@/lib/server/firebase-admin";
import { isFreshAttempt } from "@/lib/server/billing-rules";
import type { PlanId } from "@/lib/server/razorpay";

const REUSE_WINDOW_MS = 10 * 60 * 1000;

export type OrderResult = { orderId: string; amount: number; currency: string; keyId: string };
export type KeyOutcome = { kind: "ok"; order: OrderResult } | { kind: "busy" } | { kind: "mismatch" };

/**
 * Returns the order for this purchase attempt. A repeat request with the same
 * key gets the same order, and a request that arrives while the first is still
 * being created is refused, so one attempt never makes two orders.
 */
export async function orderForKey(
  uid: string,
  plan: PlanId,
  key: string,
  make: () => Promise<OrderResult>,
): Promise<KeyOutcome> {
  const db = adminDb();
  const ref = db.doc(`orderKeys/${createHash("sha256").update(`${uid}:${key}`).digest("hex")}`);
  const now = Date.now();

  const claim = await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const data = snap.data() as { plan?: string; createdAt?: number; order?: OrderResult | null } | undefined;
    if (data && isFreshAttempt(data.createdAt ?? 0, now, REUSE_WINDOW_MS)) {
      if (data.plan !== plan) return { kind: "mismatch" as const };
      if (data.order) return { kind: "existing" as const, order: data.order };
      return { kind: "busy" as const };
    }
    tx.set(ref, { uid, plan, createdAt: now, order: null });
    return { kind: "claimed" as const };
  });

  if (claim.kind === "mismatch") return { kind: "mismatch" };
  if (claim.kind === "busy") return { kind: "busy" };
  if (claim.kind === "existing") return { kind: "ok", order: claim.order };

  try {
    const order = await make();
    await ref.update({ order });
    return { kind: "ok", order };
  } catch (e) {
    // Free the key so the user can try again.
    await ref.delete().catch(() => undefined);
    throw e;
  }
}
