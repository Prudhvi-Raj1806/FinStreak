import { createHash } from "node:crypto";
import { adminDb } from "@/lib/server/firebase-admin";
import { allowRequest, HOUR } from "@/lib/server/rate-limit";
import { clientIp } from "@/lib/server/rate-limit-core";

// POST /api/waitlist  { email }
// Public: anyone can join. The email is stored once per address (a repeat
// submit is a no-op), in the server-only `waitlist` collection.
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_EMAIL = 254;

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { email?: unknown; company?: unknown } | null;
  // Honeypot: real visitors never see or fill the `company` field. A filled one
  // is a bot, so it gets the same success reply and nothing is saved.
  if (typeof body?.company === "string" && body.company.trim() !== "") {
    console.warn("waitlist honeypot filled", { at: new Date().toISOString() });
    return Response.json({ ok: true });
  }
  // Five requests per IP per hour. Bots that get past the honeypot still stop here.
  if (!(await allowRequest(`ip:${clientIp(request.headers.get("x-forwarded-for"))}:waitlist`, 5, HOUR))) {
    return Response.json({ error: "Too many attempts. Try again later." }, { status: 429 });
  }
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!email || email.length > MAX_EMAIL || !EMAIL.test(email)) {
    return Response.json({ error: "Enter a valid email address." }, { status: 400 });
  }

  try {
    const id = createHash("sha256").update(email).digest("hex");
    await adminDb()
      .doc(`waitlist/${id}`)
      .set({ email, source: "website", createdAt: new Date() }, { merge: true });
    return Response.json({ ok: true });
  } catch (e) {
    console.error("waitlist failed", e);
    return Response.json({ error: "Could not save your email. Try again." }, { status: 502 });
  }
}
