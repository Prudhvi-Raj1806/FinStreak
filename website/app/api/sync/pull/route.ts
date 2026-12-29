import { uidFromRequest } from "@/lib/server/auth";
import { db } from "@/lib/server/db";
import { buildPull } from "@/lib/server/sync-core";
import { preflight, withCors } from "@/lib/server/cors";
import { syncTable } from "@/lib/server/sync-tables";

const MAX_ROWS = 500;
const EPOCH = "1970-01-01T00:00:00.000Z";

// GET /api/sync/pull?table=<name>&since=<ISO time>
// Returns the signed-in user's rows in that table changed after `since`.
// Requires a Firebase ID token.
export async function GET(request: Request) {
  return withCors(request, await handlePull(request));
}

export function OPTIONS(request: Request) {
  return preflight(request);
}

async function handlePull(request: Request): Promise<Response> {
  const uid = await uidFromRequest(request);
  if (!uid) {
    return Response.json({ error: "Sign in required" }, { status: 401 });
  }

  const url = new URL(request.url);
  const name = url.searchParams.get("table") ?? "";
  const spec = syncTable(name);
  if (!spec) {
    return Response.json({ error: "Unknown table" }, { status: 400 });
  }

  const since = url.searchParams.get("since") ?? EPOCH;
  if (Number.isNaN(Date.parse(since))) {
    return Response.json({ error: "Bad since" }, { status: 400 });
  }

  const q = buildPull(name, spec, uid, new Date(since).toISOString(), MAX_ROWS);
  // The user is set in the same transaction as the read, so row level security can check it.
  const sql = db();
  const results = await sql.transaction([
    sql.query("select set_config('app.user_id', $1, true)", [uid]),
    sql.query(q.text, q.params),
  ]);
  const rows = results[1] as Record<string, unknown>[];
  return Response.json({ rows, hasMore: rows.length === MAX_ROWS });
}
