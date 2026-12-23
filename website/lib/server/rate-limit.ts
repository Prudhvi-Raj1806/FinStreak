import { createHash } from "node:crypto";
import { adminDb } from "@/lib/server/firebase-admin";
import { decide, type WindowState } from "@/lib/server/rate-limit-core";

/**
 * Counts one request against `key` (for example "ip:1.2.3.4:waitlist") in a
 * Firestore transaction. Returns false once the window's limit is used up.
 * State lives in `ratelimits`, which the Firestore rules close to clients.
 */
export async function allowRequest(key: string, limit: number, windowMs: number): Promise<boolean> {
  const id = createHash("sha256").update(key).digest("hex");
  const db = adminDb();
  const ref = db.doc(`ratelimits/${id}`);
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const state = (snap.data() as WindowState | undefined) ?? null;
    const decision = decide(state, Date.now(), limit, windowMs);
    if (decision.allowed) tx.set(ref, decision.next);
    return decision.allowed;
  });
}

export const HOUR = 60 * 60 * 1000;
