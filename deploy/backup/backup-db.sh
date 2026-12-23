#!/usr/bin/env bash
# Nightly encrypted dump of the FinStreak database, copied off the server.
#
# Needs, from the environment (never printed, never committed):
#   DATABASE_URL     the connection string for the backup role (see LAUNCH.md)
#   AGE_RECIPIENT    the public key from `age-keygen` (the private key stays off the server)
#   BACKUP_REMOTE    an rclone remote, for example b2:finstreak-backups
#
# Cron example (as the deploy user):
#   0 2 * * * cd /opt/finstreak/deploy && set -a && . ./.env.production && set +a && ./backup/backup-db.sh >> /var/log/finstreak-backup.log 2>&1
set -euo pipefail

: "${DATABASE_URL:?set DATABASE_URL}"
: "${AGE_RECIPIENT:?set AGE_RECIPIENT (public key from age-keygen)}"
: "${BACKUP_REMOTE:?set BACKUP_REMOTE (rclone remote)}"

stamp="$(date -u +%Y%m%dT%H%M%SZ)"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
out="$work/finstreak-$stamp.sql.age"

pg_dump --no-owner --no-privileges "$DATABASE_URL" | age -r "$AGE_RECIPIENT" -o "$out"

size="$(stat -c %s "$out")"
if [ "$size" -lt 1024 ]; then
  echo "backup $stamp is only $size bytes; refusing to upload it" >&2
  exit 1
fi

rclone copyto "$out" "$BACKUP_REMOTE/finstreak-$stamp.sql.age"
echo "backup $stamp uploaded ($size bytes)"
