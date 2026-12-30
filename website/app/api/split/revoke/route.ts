import { uidFromRequest } from "@/lib/server/auth";
import { db } from "@/lib/server/db";
import { isUuid } from "@/lib/server/split-shares";

// POST /api/split/revoke {shareId}: the owner ends a share. Friends who joined lose the group
// at once, and the code stops working. The owner's group itself is not changed.
export async function POST(request: Request) {
  const uid = await uidFromRequest(request);
  if (!uid) return Response.json({ error: "Sign in required" }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { shareId?: unknown } | null;
  if (!isUuid(body?.shareId)) return Response.json({ error: "Bad share" }, { status: 400 });
  const done = await db()`
    update split_group_shares set revoked_at = now()
    where id = ${body.shareId} and user_id = ${uid} and revoked_at is null
    returning id`;
  if (done.length === 0) return Response.json({ error: "Not found" }, { status: 404 });
  return Response.json({ ok: true });
}
