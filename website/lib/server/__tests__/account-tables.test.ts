import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { ACCOUNT_TABLES } from "../account-tables.ts";
import { buildPull, buildUpsert } from "../sync-core.ts";
import { SYNC_TABLES } from "../sync-tables.ts";

const schema = readFileSync(path.join(import.meta.dirname, "../../../../db/schema.sql"), "utf8");

/** Table names defined in db/schema.sql, in file order. */
function schemaTables(): string[] {
  return [...schema.matchAll(/create table ([a-z_]+)/g)].map((m) => m[1]);
}

/** Foreign keys as [child, parent] pairs, read from the `references` clauses. */
function foreignKeys(): [string, string][] {
  const pairs: [string, string][] = [];
  let current = "";
  for (const line of schema.split("\n")) {
    const create = line.match(/^create table ([a-z_]+)/);
    if (create) current = create[1];
    for (const ref of line.matchAll(/references ([a-z_]+)\(/g)) {
      pairs.push([current, ref[1]]);
    }
  }
  return pairs;
}

test("account deletion covers every table in the schema", () => {
  const inSchema = schemaTables().sort();
  const inList = [...ACCOUNT_TABLES].sort();
  assert.deepEqual(inList, inSchema);
});

test("account deletion lists no table twice", () => {
  assert.equal(new Set(ACCOUNT_TABLES).size, ACCOUNT_TABLES.length);
});

test("every synced table is covered by account deletion", () => {
  for (const name of Object.keys(SYNC_TABLES)) {
    assert.ok(ACCOUNT_TABLES.includes(name), `${name} is synced but not deleted`);
  }
});

test("parents come before children, so reverse deletion removes children first", () => {
  for (const [child, parent] of foreignKeys()) {
    assert.ok(
      ACCOUNT_TABLES.indexOf(parent) < ACCOUNT_TABLES.indexOf(child),
      `${child} references ${parent} but is listed before it`,
    );
  }
});

test("pull only ever reads the caller's rows", () => {
  const spec = SYNC_TABLES.accounts;
  const q = buildPull("accounts", spec, "uid-A", "1970-01-01T00:00:00.000Z", 10);
  assert.match(q.text, /where user_id = \$1/);
  assert.equal(q.params[0], "uid-A");
});

test("upsert refuses a row that tries to name its owner", () => {
  const spec = SYNC_TABLES.accounts;
  const row: Record<string, unknown> = { [spec.pk]: "row-1", updated_at: "2026-01-01T00:00:00.000Z", user_id: "uid-B" };
  assert.throws(() => buildUpsert("accounts", spec, "uid-A", row), /Column not synced: user_id/);
});

test("upsert writes the caller's id and only updates rows the caller already owns", () => {
  const spec = SYNC_TABLES.accounts;
  const row: Record<string, unknown> = { [spec.pk]: "row-1", updated_at: "2026-01-01T00:00:00.000Z" };
  const q = buildUpsert("accounts", spec, "uid-A", row);
  assert.equal(q.params[0], "uid-A");
  assert.ok(!q.params.includes("uid-B"));
  assert.match(q.text, /on conflict/i);
  assert.match(q.text, /user_id = excluded\.user_id/);
});

test("the baseline migration matches db/schema.sql, so the two cannot drift", () => {
  const baseline = readFileSync(path.join(import.meta.dirname, "../../../../db/migrations/0001_baseline.sql"), "utf8");
  assert.equal(baseline, schema);
});

test("the pending row level security migration covers every user table", () => {
  const pending = readFileSync(path.join(import.meta.dirname, "../../../../db/pending/0002_row_level_security.sql"), "utf8");
  for (const table of schemaTables()) {
    assert.match(pending, new RegExp(`alter table ${table} force row level security`), `${table} has no RLS in the pending migration`);
  }
});
