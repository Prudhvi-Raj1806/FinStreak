import type { SyncTable } from "./sync-tables";

/** A parameterised query. Values never go into the SQL text. */
export type Query = { text: string; params: unknown[] };

const SAFE_NAME = /^[a-z_][a-z0-9_]*$/;
const MAX_TEXT = 2000;
// Streak history grows by one day per reconcile, so this allows years of entries.
const MAX_ARRAY = 5000;

/** Quotes a table or column name after checking it is a plain identifier. */
function ident(name: string): string {
  if (!SAFE_NAME.test(name)) throw new Error(`Bad identifier: ${name}`);
  return `"${name}"`;
}

/** Only scalars and arrays of strings may be stored. Anything else is rejected. */
function checkValue(column: string, value: unknown): unknown {
  if (value === null) return null;
  if (typeof value === "string") {
    if (value.length > MAX_TEXT) throw new Error(`Value too long in ${column}`);
    return value;
  }
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new Error(`Bad number in ${column}`);
    return value;
  }
  if (typeof value === "boolean") return value;
  if (Array.isArray(value) && value.length <= MAX_ARRAY && value.every((v) => typeof v === "string" && v.length <= MAX_TEXT)) return value;
  throw new Error(`Unsupported value in ${column}`);
}

/** Rows changed since `since`, oldest first, for one user. */
export function buildPull(table: string, spec: SyncTable, uid: string, since: string, limit: number): Query {
  const columns = spec.columns.map(ident).join(", ");
  return {
    text:
      `select ${columns} from ${ident(table)} ` +
      `where user_id = $1 and updated_at > $2 ` +
      `order by updated_at asc, ${ident(spec.pk)} asc limit $3`,
    params: [uid, since, limit],
  };
}

/**
 * Insert-or-update for one row. The update only applies when the stored row
 * belongs to the same user and is not newer than the incoming one (last write
 * wins). Rows owned by someone else are left alone.
 */
export function buildUpsert(table: string, spec: SyncTable, uid: string, row: Record<string, unknown>): Query {
  if (typeof row !== "object" || row === null || Array.isArray(row)) throw new Error("Row must be an object");
  for (const key of Object.keys(row)) {
    if (!spec.columns.includes(key)) throw new Error(`Column not synced: ${key}`);
  }
  if (!(spec.pk in row)) throw new Error(`Missing ${spec.pk}`);
  if (typeof row.updated_at !== "string") throw new Error("Missing updated_at");

  const columns = spec.columns.filter((c) => c in row);
  const values = columns.map((c) => checkValue(c, row[c]));
  const insertCols = ["user_id", ...columns].map(ident).join(", ");
  const placeholders = ["$1", ...columns.map((_, i) => `$${i + 2}`)].join(", ");
  const updates = columns
    .filter((c) => c !== spec.pk)
    .map((c) => `${ident(c)} = excluded.${ident(c)}`)
    .join(", ");
  const t = ident(table);

  return {
    text:
      `insert into ${t} (${insertCols}) values (${placeholders}) ` +
      `on conflict (${ident(spec.pk)}) do update set ${updates} ` +
      `where ${t}.user_id = excluded.user_id and ${t}.updated_at <= excluded.updated_at`,
    params: [uid, ...values],
  };
}
