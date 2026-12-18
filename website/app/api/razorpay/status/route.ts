import type { Timestamp } from "firebase-admin/firestore";
import { uidFromRequest } from "@/lib/server/auth";
import { adminDb } from "@/lib/server/firebase-admin";

// GET /api/razorpay/status
// Requires a Firebase ID token. Returns this user's premium state, as written
// by the verify route and the webhook.
export async function GET(request: Request) {
  const uid = await uidFromRequest(request);
  if (!uid) {
    return Response.json({ error: "Sign in required" }, { status: 401 });
  }

  try {
    const snap = await adminDb().doc(`users/${uid}/billing/entitlement`).get();
    const data = snap.data() as { plan?: unknown; expiresAt?: Timestamp } | undefined;
    const expiresAt = data?.expiresAt ? data.expiresAt.toDate() : null;
    const premium = expiresAt !== null && expiresAt.getTime() > Date.now();
    return Response.json({
      premium,
      plan: premium && typeof data?.plan === "string" ? data.plan : null,
      expiresAt: expiresAt ? expiresAt.toISOString() : null,
    });
  } catch (e) {
    console.error("status failed", e);
    return Response.json({ error: "Could not load billing status" }, { status: 502 });
  }
}
