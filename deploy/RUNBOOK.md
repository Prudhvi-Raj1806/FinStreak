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
1. Pull the new code.
2. Rebuild the dashboard if the mobile code changed (`npm run export:web` in `mobile`).
3. `cd deploy && docker compose up -d --build app caddy`.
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
