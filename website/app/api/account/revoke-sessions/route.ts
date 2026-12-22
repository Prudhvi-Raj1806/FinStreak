import { uidFromRequest } from "@/lib/server/auth";
import { adminAuth } from "@/lib/server/firebase-admin";
import { allowRequest, HOUR } from "@/lib/server/rate-limit";

// POST /api/account/revoke-sessions
// Requires a Firebase ID token. Signs the account out of every device: every
// token issued before now stops working on the next request.
export async function POST(request: Request) {
  const uid = await uidFromRequest(request);
  if (!uid) {
    return Response.json({ error: "Sign in required" }, { status: 401 });
  }
  if (!(await allowRequest(`uid:${uid}:revoke`, 5, HOUR))) {
    return Response.json({ error: "Too many attempts. Try again later." }, { status: 429 });
  }
  try {
    await adminAuth().revokeRefreshTokens(uid);
    return Response.json({ ok: true });
  } catch (e) {
    console.error(JSON.stringify({ event: "revoke_failed", message: (e as Error).message }));
    return Response.json({ error: "Could not sign out your other devices. Try again." }, { status: 502 });
  }
}
