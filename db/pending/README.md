# Pending migrations

These are written but **not applied**. The runner in `deploy/migrate.sh` reads
only `db/migrations/`.

## 0002_row_level_security.sql

Turns on row level security for all 23 user tables, with FORCE, so even the table
owner is held to the policy.

**Do not apply it yet.** The app does not set the caller's id in the database
session, so every read and write would be refused. Before applying:

1. Wrap each sync and account query in a transaction that first runs
   `select set_config('app.user_id', $1, true)` with the verified uid, as the first
   statement, in the same transaction. The Neon HTTP driver supports this with
   `sql.transaction([...])`.
2. Give the backup role `BYPASSRLS`, or `pg_dump` will dump nothing and still report success.
3. Run the two-account isolation test on staging (LAUNCH.md, section 2).
4. Then `DATABASE_URL=... ./deploy/migrate.sh` after moving the file into `db/migrations/`.
