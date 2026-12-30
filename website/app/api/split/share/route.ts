import { uidFromRequest } from "@/lib/server/auth";
import { db } from "@/lib/server/db";
import { allowRequest, HOUR } from "@/lib/server/rate-limit";
import { cleanLabel, isUuid, makeInviteCode } from "@/lib/server/split-shares";

// GET /api/split/share?groupId=<id>: the owner's active share code for a group, if any.
// POST /api/split/share {groupId, ownerLabel}: makes a share code for a group the caller owns,
// or returns the one already made. Friends who join see the group read-only.
export async function GET(request: Request) {
  const uid = await uidFromRequest(request);
  if (!uid) return Response.json({ error: "Sign in required" }, { status: 401 });
  const groupId = new URL(request.url).searchParams.get("groupId");
  if (!isUuid(groupId)) return Response.json({ error: "Bad group" }, { status: 400 });
  const sql = db();
  const rows = await sql`
    select id, invite_code, owner_label from split_group_shares
    where user_id = ${uid} and group_id = ${groupId} and revoked_at is null
    limit 1`;
  const share = rows[0];
  if (!share) return Response.json({ share: null });
  return Response.json({ share: { shareId: share.id, code: share.invite_code, ownerLabel: share.owner_label } });
}

export async function POST(request: Request) {
  const uid = await uidFromRequest(request);
  if (!uid) return Response.json({ error: "Sign in required" }, { status: 401 });
  if (!(await allowRequest(`uid:${uid}:split-share`, 60, HOUR))) {
    return Response.json({ error: "Too many attempts. Try again later." }, { status: 429 });
  }
  const body = (await request.json().catch(() => null)) as { groupId?: unknown; ownerLabel?: unknown } | null;
  const groupId = body?.groupId;
  const ownerLabel = cleanLabel(body?.ownerLabel);
  if (!isUuid(groupId)) return Response.json({ error: "Bad group" }, { status: 400 });
  if (!ownerLabel) return Response.json({ error: "Add your name for friends to see" }, { status: 400 });

  const sql = db();
  const owned = await sql`
    select id from split_groups where id = ${groupId} and user_id = ${uid} and deleted_at is null`;
  if (owned.length === 0) return Response.json({ error: "Group not found" }, { status: 404 });

  const existing = await sql`
    select id, invite_code, owner_label from split_group_shares
    where user_id = ${uid} and group_id = ${groupId} and revoked_at is null
    limit 1`;
  if (existing[0]) {
    return Response.json({ share: { shareId: existing[0].id, code: existing[0].invite_code, ownerLabel: existing[0].owner_label } });
  }

  // The partial unique index allows one active share per group. A second request that
  // loses the race gets the share the first one made. A clash on the code itself is retried.
  for (let attempt = 0; attempt < 3; attempt++) {
    let made;
    try {
      made = await sql`
        insert into split_group_shares (user_id, group_id, owner_label, invite_code)
        values (${uid}, ${groupId}, ${ownerLabel}, ${makeInviteCode()})
        on conflict (group_id) where revoked_at is null do nothing
        returning id, invite_code`;
    } catch {
      continue;
    }
    if (made[0]) {
      return Response.json({ share: { shareId: made[0].id, code: made[0].invite_code, ownerLabel } });
    }
    const winner = await sql`
      select id, invite_code, owner_label from split_group_shares
      where group_id = ${groupId} and revoked_at is null limit 1`;
    if (winner[0]) {
      return Response.json({ share: { shareId: winner[0].id, code: winner[0].invite_code, ownerLabel: winner[0].owner_label } });
    }
  }
  return Response.json({ error: "Could not make a code. Try again." }, { status: 503 });
}
