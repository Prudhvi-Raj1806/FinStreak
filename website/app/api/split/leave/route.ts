import { uidFromRequest } from "@/lib/server/auth";
import { db } from "@/lib/server/db";
import { isUuid } from "@/lib/server/split-shares";

// POST /api/split/leave {shareId}: the caller stops seeing a shared group. The owner's group is not changed.
export async function POST(request: Request) {
  const uid = await uidFromRequest(request);
  if (!uid) return Response.json({ error: "Sign in required" }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { shareId?: unknown } | null;
  if (!isUuid(body?.shareId)) return Response.json({ error: "Bad share" }, { status: 400 });
  await db()`delete from split_group_joins where share_id = ${body.shareId} and user_id = ${uid}`;
  return Response.json({ ok: true });
}
