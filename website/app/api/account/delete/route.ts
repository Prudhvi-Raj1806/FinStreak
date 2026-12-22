import { identityFromRequest } from "@/lib/server/auth";
import { db } from "@/lib/server/db";
import { adminAuth, adminDb } from "@/lib/server/firebase-admin";
import { SYNC_TABLES } from "@/lib/server/sync-tables";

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

  try {
    // Child tables are listed after their parents in SYNC_TABLES, so deleting in
    // reverse removes children first (for example splits before transactions).
    const sql = db();
    for (const table of Object.keys(SYNC_TABLES).reverse()) {
      await sql.query(`delete from ${table} where user_id = $1`, [uid]);
    }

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
