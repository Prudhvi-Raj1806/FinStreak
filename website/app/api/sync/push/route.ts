import { uidFromRequest } from "@/lib/server/auth";
import { db } from "@/lib/server/db";
import { buildUpsert } from "@/lib/server/sync-core";
import { preflight, withCors } from "@/lib/server/cors";
import { syncTable } from "@/lib/server/sync-tables";

const MAX_ROWS = 200;
const MAX_BODY_CHARS = 2_000_000;

// POST /api/sync/push  { table: string, rows: object[] }
// Writes the device's changed rows. Each row is kept only if it is newer than
// the stored copy. Requires a Firebase ID token.
export async function POST(request: Request) {
  return withCors(request, await handlePush(request));
}

export function OPTIONS(request: Request) {
  return preflight(request);
}

async function handlePush(request: Request): Promise<Response> {
  const uid = await uidFromRequest(request);
  if (!uid) {
    return Response.json({ error: "Sign in required" }, { status: 401 });
  }

  // Reject oversized requests before parsing them. A full push is 200 rows, far below this.
  const text = await request.text();
  if (text.length > MAX_BODY_CHARS) {
    return Response.json({ error: "Request too large" }, { status: 413 });
  }
  let parsed: unknown = null;
  try {
    parsed = JSON.parse(text);
  } catch {
    parsed = null;
  }
  const body = parsed as { table?: unknown; rows?: unknown } | null;
  const name = typeof body?.table === "string" ? body.table : "";
  const spec = syncTable(name);
  if (!spec) {
    return Response.json({ error: "Unknown table" }, { status: 400 });
  }
  if (!Array.isArray(body?.rows) || body.rows.length > MAX_ROWS) {
    return Response.json({ error: `rows must be an array of at most ${MAX_ROWS}` }, { status: 400 });
  }

  let queries;
  try {
    queries = body.rows.map((row) => buildUpsert(name, spec, uid, row as Record<string, unknown>));
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 400 });
  }

  const sql = db();
  // The user is set in the same transaction as the writes, so row level security can check it.
  await sql.transaction([
    sql.query("select set_config('app.user_id', $1, true)", [uid]),
    ...queries.map((q) => sql.query(q.text, q.params)),
  ]);
  return Response.json({ accepted: queries.length });
}
