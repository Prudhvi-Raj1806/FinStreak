#!/usr/bin/env bash
# Applies db/migrations/*.sql in name order. Each file runs once, in its own
# transaction, and is recorded in schema_migrations.
#
#   DATABASE_URL=... ./deploy/migrate.sh                    apply pending migrations
#   DATABASE_URL=... ./deploy/migrate.sh --baseline 0001    record 0001 as applied WITHOUT running it.
#                                                           Use this once, on the existing production database,
#                                                           whose tables already match db/migrations/0001_baseline.sql.
#
# Rollback: each migration has a matching down file in db/migrations/down/ when it
# can be reversed. Apply the down file by hand, then delete its row in schema_migrations.
set -euo pipefail

: "${DATABASE_URL:?set DATABASE_URL}"
root="$(cd "$(dirname "$0")/.." && pwd)"
dir="$root/db/migrations"

psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -q -c \
  "create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now());"

if [ "${1:-}" = "--baseline" ]; then
  name="$(basename "$(ls "$dir"/"${2:?give the migration number, for example 0001}"_*.sql)")"
  psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -q -c "insert into schema_migrations (name) values ('$name') on conflict do nothing;"
  echo "recorded $name as applied (not run)"
  exit 0
fi

for file in "$dir"/*.sql; do
  name="$(basename "$file")"
  done_already="$(psql "$DATABASE_URL" -At -c "select 1 from schema_migrations where name = '$name'")"
  if [ "$done_already" = "1" ]; then
    continue
  fi
  echo "applying $name"
  work="$(mktemp)"
  { cat "$file"; echo ";"; echo "insert into schema_migrations (name) values ('$name');"; } > "$work"
  psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -1 -q -f "$work"
  rm -f "$work"
done
echo "migrations up to date"
