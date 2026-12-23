import { uidFromRequest } from "@/lib/server/auth";
import { isValidIdempotencyKey } from "@/lib/server/billing-rules";
import { createOrder, isPlanId } from "@/lib/server/razorpay";
import { allowRequest, HOUR } from "@/lib/server/rate-limit";
import { orderForKey } from "@/lib/server/order-keys";

// POST /api/razorpay/order  { plan: "monthly" | "yearly", idempotencyKey: string }
// Requires a Firebase ID token. Returns a Razorpay order for the app to pay.
// The same idempotencyKey always returns the same order, so a double tap cannot
// create two orders.
export async function POST(request: Request) {
  const uid = await uidFromRequest(request);
  if (!uid) {
    return Response.json({ error: "Sign in required" }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as { plan?: unknown; idempotencyKey?: unknown } | null;
  if (!body || !isPlanId(body.plan)) {
    return Response.json({ error: "Unknown plan" }, { status: 400 });
  }
  if (!isValidIdempotencyKey(body.idempotencyKey)) {
    return Response.json({ error: "Missing purchase key" }, { status: 400 });
  }

  if (!(await allowRequest(`uid:${uid}:order`, 10, HOUR))) {
    return Response.json({ error: "Too many attempts. Try again later." }, { status: 429 });
  }

  try {
    const outcome = await orderForKey(uid, body.plan, body.idempotencyKey, () => createOrder({ uid, plan: body.plan as "monthly" | "yearly" }));
    if (outcome.kind === "busy") {
      return Response.json({ error: "This purchase is already being set up. Try again in a moment." }, { status: 409 });
    }
    if (outcome.kind === "mismatch") {
      return Response.json({ error: "This purchase key was used for another plan." }, { status: 409 });
    }
    return Response.json(outcome.order);
  } catch (e) {
    console.error("order failed", e);
    return Response.json({ error: "Could not start payment" }, { status: 502 });
  }
}
