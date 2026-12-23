#!/usr/bin/env bash
# Restores the newest backup into a SCRATCH database and checks it. Never run
# this against production: it refuses if the scratch URL matches DATABASE_URL.
#
# Needs:
#   SCRATCH_DATABASE_URL   an empty database you can throw away (for example a Neon branch)
#   AGE_IDENTITY           path to the private age key, kept off the server
#   BACKUP_REMOTE          the same rclone remote the backups go to
set -euo pipefail

: "${SCRATCH_DATABASE_URL:?set SCRATCH_DATABASE_URL}"
: "${AGE_IDENTITY:?set AGE_IDENTITY (path to the private age key)}"
: "${BACKUP_REMOTE:?set BACKUP_REMOTE (rclone remote)}"
if [ -n "${DATABASE_URL:-}" ] && [ "$SCRATCH_DATABASE_URL" = "$DATABASE_URL" ]; then
  echo "SCRATCH_DATABASE_URL is the production database. Refusing." >&2
  exit 1
fi

work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

latest="$(rclone lsf "$BACKUP_REMOTE" | sort | tail -n 1)"
[ -n "$latest" ] || { echo "no backups found in $BACKUP_REMOTE" >&2; exit 1; }
rclone copyto "$BACKUP_REMOTE/$latest" "$work/dump.sql.age"
age -d -i "$AGE_IDENTITY" -o "$work/dump.sql" "$work/dump.sql.age"

psql "$SCRATCH_DATABASE_URL" -v ON_ERROR_STOP=1 -q -c "drop schema public cascade; create schema public;"
psql "$SCRATCH_DATABASE_URL" -v ON_ERROR_STOP=1 -q -f "$work/dump.sql"

# Every user table must exist and be readable. Counts are printed so you can compare with production.
for t in accounts transactions budgets goals loans streaks; do
  n="$(psql "$SCRATCH_DATABASE_URL" -At -c "select count(*) from $t")"
  echo "$t: $n rows"
done
echo "restore of $latest verified"
