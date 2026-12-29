import { identityFromRequest } from "@/lib/server/auth";
import { db } from "@/lib/server/db";
import { adminAuth, adminDb } from "@/lib/server/firebase-admin";
import { ACCOUNT_TABLES } from "@/lib/server/account-tables";
import { allowRequest, HOUR } from "@/lib/server/rate-limit";

// POST /api/account/delete
// Requires a Firebase ID token. Permanently deletes the signed-in account:
// its synced data, its profile and billing records in Firestore, and the
// sign-in itself. Payment records (the `payments` collection) are kept; see
// the privacy policy.
export async function POST(request: Request) {
  const identity = await identityFromRequest(request);
  if (!identity) {
    return Response.json({ error: "Sign in required" }, { status: 401 });
  }
  const uid = identity.uid;
  if (!(await allowRequest(`uid:${uid}:delete`, 3, HOUR))) {
    return Response.json({ error: "Too many attempts. Try again later." }, { status: 429 });
  }

  try {
    // Children are listed after their parents, so deleting in reverse removes
    // children first (for example splits before transactions).
    // One transaction, with the user set, so row level security lets every delete through.
    const sql = db();
    await sql.transaction([
      sql.query("select set_config('app.user_id', $1, true)", [uid]),
      ...[...ACCOUNT_TABLES].reverse().map((table) => sql.query(`delete from ${table} where user_id = $1`, [uid])),
    ]);

    const firestore = adminDb();
    await firestore.recursiveDelete(firestore.doc(`users/${uid}`));

    try {
      await adminAuth().deleteUser(uid);
    } catch (e) {
      // Already gone: the goal is met.
      if ((e as { code?: string }).code !== "auth/user-not-found") throw e;
    }

    return Response.json({ ok: true });
  } catch (e) {
    console.error("account delete failed", e);
    return Response.json({ error: "Could not delete your account. Try again." }, { status: 502 });
  }
}
