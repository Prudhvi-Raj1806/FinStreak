import { uidFromRequest } from "@/lib/server/auth";
import { db } from "@/lib/server/db";
import { isUuid, memberLabel } from "@/lib/server/split-shares";

// GET /api/split/shared: the groups the caller has joined.
// GET /api/split/shared?shareId=<id>: one group, read-only, with the owner's names
// for each person. Only the owner can change it; a friend only reads it.
export async function GET(request: Request) {
  const uid = await uidFromRequest(request);
  if (!uid) return Response.json({ error: "Sign in required" }, { status: 401 });
  const sql = db();
  const shareId = new URL(request.url).searchParams.get("shareId");

  if (!shareId) {
    const rows = await sql`
      select s.id, s.owner_label, g.name as group_name
      from split_group_joins j
      join split_group_shares s on s.id = j.share_id and s.revoked_at is null
      join split_groups g on g.id = s.group_id and g.deleted_at is null
      where j.user_id = ${uid}
      order by g.name`;
    return Response.json({
      groups: rows.map((r) => ({ shareId: r.id, ownerLabel: r.owner_label, groupName: r.group_name })),
    });
  }

  if (!isUuid(shareId)) return Response.json({ error: "Bad share" }, { status: 400 });
  const access = await sql`
    select s.user_id, s.owner_label, s.group_id, g.name as group_name, g.member_ids
    from split_group_joins j
    join split_group_shares s on s.id = j.share_id and s.revoked_at is null
    join split_groups g on g.id = s.group_id and g.deleted_at is null
    where j.user_id = ${uid} and j.share_id = ${shareId}
    limit 1`;
  const shared = access[0];
  if (!shared) return Response.json({ error: "Not found" }, { status: 404 });

  const owner: string = shared.user_id;
  const ownerLabel: string = shared.owner_label;
  const memberIds: string[] = (shared.member_ids as string[]) ?? [];
  const friends = await sql`
    select id, name from split_friends
    where user_id = ${owner} and deleted_at is null and id::text = any(${memberIds})`;
  const friendNames = new Map<string, string>(friends.map((f) => [String(f.id), String(f.name)]));
  const label = (key: string) => memberLabel(key, ownerLabel, friendNames);

  const expenses = await sql`
    select id, description, amount_paise, paid_by, shared_with, spent_on
    from split_expenses
    where user_id = ${owner} and group_id = ${shared.group_id} and deleted_at is null
    order by spent_on desc`;
  const settlements = await sql`
    select id, from_key, to_key, amount_paise, settled_on
    from split_settlements
    where user_id = ${owner} and group_id = ${shared.group_id} and deleted_at is null
    order by settled_on desc`;

  return Response.json({
    groupName: shared.group_name,
    ownerLabel,
    members: memberIds.map((key) => ({ key, name: label(key) })),
    expenses: expenses.map((e) => ({
      id: e.id,
      description: e.description,
      amountPaise: Number(e.amount_paise),
      paidBy: label(String(e.paid_by)),
      sharedWith: (e.shared_with as string[]).map(label),
      spentOn: new Date(e.spent_on).toISOString(),
    })),
    settlements: settlements.map((s) => ({
      id: s.id,
      from: label(String(s.from_key)),
      to: label(String(s.to_key)),
      amountPaise: Number(s.amount_paise),
      settledOn: new Date(s.settled_on).toISOString(),
    })),
  });
}
