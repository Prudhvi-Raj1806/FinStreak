import { uidFromRequest } from "@/lib/server/auth";
import { db } from "@/lib/server/db";
import { allowRequest, HOUR } from "@/lib/server/rate-limit";
import { normaliseCode } from "@/lib/server/split-shares";

// POST /api/split/join {code}: joins a shared group with its share code. The
// friend then sees the group read-only. Codes are rate limited, so they cannot be guessed.
export async function POST(request: Request) {
  const uid = await uidFromRequest(request);
  if (!uid) return Response.json({ error: "Sign in required" }, { status: 401 });
  if (!(await allowRequest(`uid:${uid}:split-join`, 30, HOUR))) {
    return Response.json({ error: "Too many attempts. Try again later." }, { status: 429 });
  }
  const body = (await request.json().catch(() => null)) as { code?: unknown } | null;
  const code = normaliseCode(body?.code);
  if (!code) return Response.json({ error: "That code does not look right." }, { status: 400 });

  const sql = db();
  const found = await sql`
    select s.id, s.user_id, s.owner_label, g.name as group_name
    from split_group_shares s
    join split_groups g on g.id = s.group_id and g.deleted_at is null
    where s.invite_code = ${code} and s.revoked_at is null
    limit 1`;
  const share = found[0];
  if (!share) return Response.json({ error: "No shared group has that code." }, { status: 404 });
  if (share.user_id === uid) return Response.json({ error: "That is your own group." }, { status: 400 });

  await sql`
    insert into split_group_joins (share_id, user_id) values (${share.id}, ${uid})
    on conflict (share_id, user_id) do nothing`;
  return Response.json({ shareId: share.id, ownerLabel: share.owner_label, groupName: share.group_name });
}
