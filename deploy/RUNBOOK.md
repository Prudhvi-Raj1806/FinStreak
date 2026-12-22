# FinStreak production runbook (Hostinger KVM4)

## What runs where
- **Website, sync API, AI API**: the `app` container (Next.js, built from `../website`).
- **HTTPS and routing**: the `caddy` container. It issues certificates automatically and serves the dashboard.
- **Dashboard**: the Expo web build, in `deploy/dashboard`, served by Caddy.
- **Database**: Neon (managed Postgres). The VPS does not run a database.
- **Auth**: Firebase (project `finella-dev`). Tokens are checked on the server.
- **Mobile app**: built with EAS, not on the VPS. It calls the website API.

## One-time setup on the VPS
1. Point the DNS records for the app domain (`finstreak.app`, `www`) and the dashboard domain (`dashboard`) at the VPS IP.
2. Install Docker and the Compose plugin.
3. Copy the `deploy` folder and the `website` folder to the server (for example into `/opt/finstreak`).
4. Create `deploy/.env` from `deploy/.env.example` and fill in the domains, the ACME email and the public Firebase values.
5. Create `deploy/.env.production` from `deploy/.env.production.example` and fill in the secrets. Keep it on the server only.
6. Build the dashboard on a machine with Node (or on the server): `cd mobile && npx expo export --platform web --output-dir ../deploy/dashboard --clear`. Copy `deploy/dashboard` to the server if you built it elsewhere.
7. Start the stack: `cd deploy && docker compose up -d --build`.

## Deploying a new release
1. Pull the new code and note the commit: `git rev-parse --short HEAD`.
2. Apply any new migrations: `DATABASE_URL=... ./migrate.sh` (from `deploy/`). Migrations run before the new code starts.
3. Rebuild the dashboard if the mobile code changed (`npm run export:web` in `mobile`).
4. Build and start, tagged with the commit: `APP_TAG=<commit> docker compose up -d --build app caddy`.
4. Check: `curl -I https://<APP_DOMAIN>/` returns 200, and `curl -i https://<APP_DOMAIN>/api/sync/pull?table=accounts` returns 401 (no token).

## Checks after each deploy
- Sign in on the dashboard and on the app.
- Add a transaction, press Sync now, and confirm it arrives in Neon.
- Reconcile once and confirm the streak syncs.

## Rollback
`docker compose` keeps the previous image. Check out the previous commit in `website`, then run `docker compose up -d --build app`.

## Logs and health
- `docker compose logs -f app` and `docker compose logs -f caddy`.
- The `app` container has a health check on `/`.

## Secrets (never commit)
`deploy/.env.production` holds DATABASE_URL, FIREBASE_SERVICE_ACCOUNT_JSON, GEMINI_API_KEY, and the Razorpay keys. Rotate any key that has been pasted into chat or a log.

## Rollback
Each release is tagged with its commit, so the last good one is one command away:

```bash
cd /opt/finstreak/deploy && APP_TAG=<previous-commit> docker compose up -d app
```

Use `docker images finstreak/app` to list the tags on the server. Migrations are not reversed automatically: if the release ran a migration, run its down file (see `db/migrations/down/`) first, then roll back the code.

Tell the person named in LAUNCH.md section 8 whenever you roll back.

## Backups
1. Create a key pair on your own computer, not on the server: `age-keygen -o finstreak-backup.key`. Copy the public key (the `age1…` line) into `AGE_RECIPIENT` in `deploy/.env.production`. Keep the private key somewhere off the server.
2. Set up an rclone remote for off-box storage (for example Backblaze B2), and set `BACKUP_REMOTE` to it.
3. Use a database role that can read every table (see `db/pending/README.md`, step 2).
4. Add the cron line printed at the top of `deploy/backup/backup-db.sh`.
5. Run a restore test once, and again after any schema change: set `SCRATCH_DATABASE_URL` to an empty Neon branch, `AGE_IDENTITY` to the private key, then run `./backup/restore-test.sh`. Keep the row counts it prints.

## Migrations
- The schema starts at `db/migrations/0001_baseline.sql`. On the existing production database, record it once without running it: `DATABASE_URL=... ./migrate.sh --baseline 0001`.
- Each new change is a new numbered file in `db/migrations/`. `./migrate.sh` applies the pending ones, each in its own transaction.

## Uptime and alerts
- Point an external uptime monitor (UptimeRobot, Better Stack or similar) at `https://<APP_DOMAIN>/api/health`. It returns 200 when the database answers and 503 when it does not. Alert on two failures in a row.
- The app logs one JSON line per failure: `webhook_failed`, `health_db_failed`, `revoke_failed`, `order failed`. Ship the container logs to a log service and alert on those event names and on 5xx responses (set this up in your log service).
- In the Razorpay dashboard, turn on webhook failure emails, and enable the `payment.refunded` event alongside `payment.captured`.

## Staging
Staging is a separate Neon branch and a separate Firebase project. Point a second copy of the stack at them (its own `deploy/.env` and `.env.production`). Run the two-account isolation test on staging before every production release that touches the database or auth.
