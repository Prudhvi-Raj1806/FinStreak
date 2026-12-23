import { connection } from "next/server";
import { db } from "@/lib/server/db";

// GET /api/health
// For the uptime monitor. Answers 200 when the database responds, and 503 when
// it does not. It reveals nothing about the system, and needs no sign-in.
export async function GET() {
  // Checked on every request, never at build time.
  await connection();
  try {
    await db().query("select 1 as ok", []);
    return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error(JSON.stringify({ event: "health_db_failed", message: (e as Error).message }));
    return Response.json({ ok: false }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
