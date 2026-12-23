# FinStreak launch check

Status key: **PASS** verified in code or config (file given). **FIXED** changed in this pass (commit given). **FAIL** wrong today, fix given. **MINE** only you can do it, steps given. **OPEN** could not verify from the repo; what is needed is given. **N/A** the feature does not exist yet.

## What the stack is (checked, not assumed)

- **Website and API:** Next.js 16.4.6 with React 19, in `website/`. Route handlers are in `website/app/api/`. Built as a standalone Docker image (`website/Dockerfile`).
- **Mobile app:** Expo SDK 58 and React Native, in `mobile/`. Also built for web (the dashboard).
- **Database:** Neon managed Postgres, schema in `db/schema.sql`. 23 tables, each with `user_id text not null`.
- **Auth:** Firebase Authentication (project `finella-dev`, see RUNBOOK). The server checks ID tokens with the Admin SDK.
- **Payments:** Razorpay, server routes in `website/app/api/razorpay/`.
- **AI:** Gemini, proxied by `website/app/api/ai/generate/route.ts`. The key stays on the server.
- **Hosting:** Docker Compose plus Caddy on one VPS (`deploy/docker-compose.yml`, `deploy/Caddyfile`, `deploy/RUNBOOK.md`). No Vercel config is in the repo. Confirm where you actually host.
- **Background jobs:** none tracked. No cron, queue or worker in the website or mobile code.
- **Backups:** none in the repo.
- **CI:** none. There is no `.github/workflows`.

---

## 1. Authentication

| # | Check | Status | Evidence | Your one thing |
|---|---|---|---|---|
| 1.1 | Sign-up cannot set role, plan, balance or verified | PASS | Sign-up is Firebase Auth. No route reads a role. Premium lives in `users/{uid}/billing`, which the rules block from clients (`firebase/firestore.rules`, `match /billing/{doc}`). | None |
| 1.2 | Every route checks the session on the server | PASS | `identityFromRequest` or `uidFromRequest` runs first in every sync, AI, Razorpay and account route. The webhook checks its signature instead. `waitlist` is public by design. No server actions. No admin routes exist. | None |
| 1.3 | Passwords hashed with bcrypt, argon2 or scrypt; no plaintext column | PASS | Firebase stores passwords with scrypt (Firebase's documented method). `db/schema.sql` has no password column (`grep -ci password` = 0). | None |
| 1.4 | Login rate limit per account and per IP, one error for wrong email or password | FAIL | Only Firebase's own throttling applies. Nothing in the app limits per IP. Firebase may still show different messages; check `messageForAuthError` in `mobile/src/auth/validation.ts`. | Decide the limit. Firebase App Check (reCAPTCHA) adds bot protection in the Firebase console (MINE). |
| 1.5 | One-time codes expire in 10 min, single use, rate limited, never logged | N/A | No OTP is built. Phone login is on the backlog. | Revisit when OTP is built |
| 1.6 | Reset links single use, about 30 min, token stored hashed | FAIL | Firebase issues reset links valid for 1 hour. You cannot set 30 min in Firebase. Firebase keeps the token itself. | Accept 1 hour, or move to a custom reset flow (decision) |
| 1.7 | Password or email change invalidates other sessions | FAIL | No `revokeRefreshTokens` call anywhere (`git grep` = 0). | Add a server call after password change (see blockers) |
| 1.8 | Session secret from env, signature verified, short access tokens, rotation, server-side logout | PASS (partial) | `website/lib/server/auth.ts` calls `verifyIdToken`, which checks the signature. Firebase ID tokens last 1 hour and refresh automatically. **Logout is client-only**, so see 1.9. | None |
| 1.9 | How long a copied token works after logout | FAIL | A copied ID token works for up to 1 hour after sign-out. A copied refresh token works until it is revoked, and nothing revokes it. | Add server-side revoke on sign-out (see blockers) |
| 1.10 | Tokens in httpOnly, Secure, SameSite cookies | FAIL (design) | No cookies. The website stores the Firebase session in IndexedDB, then local storage (`website/lib/firebase.ts`). The phone stores it in AsyncStorage (`mobile/src/auth/firebase.ts`). **Plainly: an XSS on the website could read the refresh token and keep access until it is revoked.** The phone has no such XSS surface, but a rooted device could read it. | Move web sessions to Firebase session cookies (a larger change, your decision) |
| 1.11 | OAuth state and redirect URI checked against an allowlist | MINE | Google sign-in uses Firebase `signInWithPopup`, which handles state. The redirect target is limited to the domains in Firebase Console → Authentication → Settings → Authorized domains. Next rewrites `/__/auth/` (`website/next.config.ts`). | Confirm the authorized domains list contains only `finstreak.app`, `www.finstreak.app`, `dashboard.finstreak.app`, and `localhost` only if you need it |
| 1.12 | Admin role server-enforced, 2FA, no default admin in seeds | N/A | No admin role exists. `git grep` for `admin123` and admin seeds = 0. | Add when an admin area is built |

## 2. Data isolation

| # | Check | Status | Evidence | Your one thing |
|---|---|---|---|---|
| 2.1 | Two-account test: A cannot read, update or delete B's records by id | PASS (in code), OPEN (live) | Query-level test, run with `npm test` in `website/`: 7 of 7 pass, see the isolation test section below. The **live** test against a real database has not run. | Run it on staging (see below) |
| 2.2 | Every "find by id" has an owner condition | PASS | Pull filters `where user_id = $1` (`sync-core.ts`, `buildPull`). Upsert only updates rows where `user_id = excluded.user_id` (`buildUpsert`). Verify route checks `order.notes.uid === uid` (`website/app/api/razorpay/verify/route.ts`). Account deletion filters by `user_id`. | None |
| 2.3 | Row level security on every user table, forced, identity per request | FAIL | `db/schema.sql` has no `enable row level security` and no policy. Isolation depends only on the app's `where user_id` clauses. | Approve an RLS migration (see blockers). It is a schema change, so I have not run it. |
| 2.4 | The application database role cannot bypass RLS | MINE | Cannot check without the role. With no RLS it cannot be bypassed because nothing is enabled. | In the Neon console, confirm the role in `DATABASE_URL` is not the project owner |
| 2.5 | No string-built SQL, including exports | PASS | `sync-core.ts`: identifiers pass a `^[a-z_][a-z0-9_]*$` check before quoting, and values are always bound as `$n` parameters. Account deletion takes table names from the constant `ACCOUNT_TABLES` (`website/lib/server/account-tables.ts`). No reports or exports on the server. | None |
| 2.6 | Object storage private, signed URLs, namespaced uploads | N/A | No uploads or object storage. | Revisit when receipts or attachments are built |
| 2.7 | Update handlers whitelist fields | PASS | `checkValue` and `spec.columns` (`sync-tables.ts`). A column not on the list is rejected with "Column not synced" (tested). | None |
| 2.8 | Firestore rules deny by default | PASS | Catch-all `match /{document=**} { allow read, write: if false; }` at the end of `firebase/firestore.rules`. `payments`, `invites`, `gmailIndex` and `aiUsage` are server-only. | Deploy these rules: they live in `firebase/`, not in `website/`. Confirm the deployed rules match this file (MINE). |

### The isolation test

**What I ran.** `website/lib/server/__tests__/account-tables.test.ts`, run with `npm test` in `website/`. It uses Node's built-in test runner and reads `db/schema.sql` directly.

| Test | Result |
|---|---|
| Account deletion covers every table in the schema | pass |
| Account deletion lists no table twice | pass |
| Every synced table is covered by account deletion | pass |
| Parents come before children (checked from the `references` clauses) | pass |
| Pull only ever reads the caller's rows (`user_id = $1`, bound to the caller) | pass |
| Upsert refuses a row that names its own owner (`user_id`) | pass |
| Upsert writes the caller's id and only updates rows the caller already owns | pass |

**What the first run found.** Account deletion originally skipped `split_group_members` and `sync_devices`. Those rows would have stayed after a user deleted their account. The first coverage test caught it. It is fixed, and the test now stops it coming back.

**What I did not run.** A live test with two accounts against a real database. The steps are below. It needs a staging `DATABASE_URL` and two Firebase test users, neither of which I have.

1. Sign in as A and as B on staging. Keep both ID tokens.
2. As A, call `GET /api/sync/pull?table=accounts` and `POST /api/sync/push` with B's row ids in the body. Expect only A's rows, and no writes to B's rows.
3. As A, call `POST /api/account/delete`. Expect B's data to be untouched, then delete A's test account.
4. As A, call `POST /api/razorpay/verify` with an order id belonging to B. Expect 403.

## 3. Money

| # | Check | Status | Evidence | Your one thing |
|---|---|---|---|---|
| 3.1 | Amount and currency computed server-side | PASS | `PLANS` in `website/lib/server/razorpay.ts`. The client sends only `{plan}`. Currency is fixed to INR. | None |
| 3.2 | Gateway signature verified on every callback and webhook | PASS | `verifyPaymentSignature` in the verify route. `verifyWebhookSignature` in the webhook, on the raw body. Both use `timingSafeEqual`. | None |
| 3.3 | Webhook is the source of truth, not the browser redirect | PASS | Both the verify route and the webhook call `grantPremium`. It is idempotent: `payments/{paymentId}` is checked inside a Firestore transaction. | None |
| 3.4 | Webhook idempotent, retries safely, alerts on failure | PASS (idempotent), FAIL (alerts) | Idempotent per 3.3. A failure returns 500 so Razorpay retries. Failures are only `console.error`. Nobody is alerted. | Turn on Razorpay webhook failure emails and check the webhook is not disabled after repeated failures (MINE) |
| 3.5 | Pay action has an idempotency key and refuses a duplicate within a short window | FAIL | Each tap creates a new Razorpay order (`createOrder`). Nothing stops two paid orders for the same plan. The second one extends premium again. | Reuse an open order for the same user and plan within 10 minutes (see blockers) |
| 3.6 | Coupons, wallet, stock in transactions with locks | N/A | None exist. | None |
| 3.7 | Refund path exists and revokes access | FAIL | No refund handling. A refund in the Razorpay dashboard does not remove premium, because the webhook only handles `payment.captured`. | Handle `payment.refunded` and decide the refund policy (see blockers) |
| 3.8 | Auto-renewal disclosed in plain words | PASS | No auto-renewal. A one-time purchase runs for the period paid. The terms say so (`website/app/terms/page.tsx`, "Premium"). | None |
| 3.9 | Reconciliation between gateway and orders | FAIL | None exists. | Build a daily job comparing Razorpay payments with `payments` (see blockers) |

## 4. Inputs, uploads and AI

| # | Check | Status | Evidence | Your one thing |
|---|---|---|---|---|
| 4.1 | Uploads checked by magic bytes, capped, stored safely | N/A | No uploads. Statement and SMS import are not built. | Revisit with imports |
| 4.2 | Output escaped everywhere; no raw HTML of user content | PASS | React escapes text. Two `dangerouslySetInnerHTML` uses in `website/app/layout.tsx`: the theme script and the JSON-LD. Both are static, with no user data. | None |
| 4.3 | Emails and PDFs escape user content | N/A | The server sends no email or PDF. | Revisit with the waitlist email |
| 4.4 | AI: user text never in the system prompt; no tools; output never executed; per-user limit | PASS (mostly) | `website/app/api/ai/generate/route.ts` sends one user turn and no system prompt, no tools, and returns text only. The mobile app writes its own instructions into the same prompt text (`mobile/src/domain/ai.ts`). That is client-built, but it cannot grant any power. Output is shown as text. A per-user daily limit of 300 applies (`aiUsage` transaction). Guest accounts are refused. | None |
| 4.5 | Cannot be called ten thousand times | FAIL (partial) | The daily limit caps each account at 300 calls. A user can create many accounts, and nothing limits sign-ups per IP. Gemini cost is not capped in total. | Lower `AI_DAILY_LIMIT` if the budget needs it, and add a global monthly spend alert (MINE) |
| 4.6 | Times stored in UTC, shown in the user's zone | OPEN | The server quota uses a UTC day. I did not check the mobile date code for zones. | Test on a device with a non-UTC zone |
| 4.7 | Messy cases: apostrophe in a name, capital letters in an email, iPhone photo, minus quantity, zero-rupee order, payment during a dropped connection | OPEN | Not run. The waitlist lower-cases and trims email (`website/app/api/waitlist/route.ts`). Money parsing has unit tests (`mobile/src/domain`). Nothing tests the dropped-connection case, which 3.5 would expose. | Run the list on a device and on staging |

## 5. Transport, abuse and dependencies

| # | Check | Status | Evidence | Your one thing |
|---|---|---|---|---|
| 5.1 | HTTPS only, HSTS | PASS | `deploy/Caddyfile`, the `security` snippet: `Strict-Transport-Security "max-age=31536000; includeSubDomains"`. Caddy issues certificates itself. | Confirm with `curl -I` after deploy |
| 5.2 | Content Security Policy that blocks injected inline script | FAIL | No CSP header is set anywhere. Next.js inline scripts make a strict CSP need nonces. | Add a nonce-based CSP in a Next middleware, tested on staging (see blockers) |
| 5.3 | Other security headers | PASS | Caddy sets `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy: strict-origin-when-cross-origin`, and removes `Server`. | None |
| 5.4 | Rate limits per IP and per user, and where they live | FAIL | None in the app or in Caddy. Caddy's core has no rate limiter. Waitlist, order, status and account delete are unlimited. | Add a per-IP limit in the app for these routes (see blockers) |
| 5.5 | CORS names the origins | **FIXED** | `website/lib/server/cors.ts` was `Access-Control-Allow-Origin: *` on the sync API. It now allows only `www.finstreak.app`, `finstreak.app` and `dashboard.finstreak.app` in production. Localhost is added outside production. The phone app sends no Origin and is not affected. | None |
| 5.6 | Body size limits, timeouts, no debug in production | **FIXED** (size), PASS (debug), FAIL (timeouts) | Caddy now caps request bodies at 3 MB (`deploy/Caddyfile`). The sync push also rejects over 2 MB in code. Production runs `NODE_ENV=production` (`website/Dockerfile`). Razorpay and Gemini calls have timeouts. Neon queries and Firebase Admin calls have none. | Add a timeout on Neon queries if needed (minor) |
| 5.7 | Lockfile committed; audit or Dependabot on; stale dependencies listed | **FIXED** (Dependabot), FAIL (audit), OPEN (stale) | Both `package-lock.json` files are committed. `.github/dependabot.yml` is added and turns on weekly updates once pushed. `npm audit --omit=dev`: **website 5 high; app 22 moderate and 15 high.** Stale list not run. | Review the audit (`npm audit`) and fix the high ones before launch. Run `npm view <package> time.modified` on the dependency list to find ones unpublished for two years. |
| 5.8 | Bot protection on sign-up and contact, honeypot that alerts | **FIXED** (honeypot), FAIL (sign-up) | The waitlist has a hidden `company` field (`website/components/Waitlist.tsx`). A filled field is logged as `waitlist honeypot filled` and not saved. Logs are not alerts. No bot protection on sign-up. | Enable Firebase App Check or reCAPTCHA (MINE) |
| 5.9 | Own server: firewall default-deny, only 80 and 443, SSH keys only, root login off, fail2ban, unattended upgrades | MINE | The VPS is not bought yet. | Follow the steps below. |
| 5.10 | Docker publishes no port past the firewall | PASS | `deploy/docker-compose.yml`: the app uses `expose: 3000` (internal only). Only Caddy publishes `80` and `443`. Postgres is Neon, so no database port is open on the VPS. | None |
| 5.11 | Fake admin route and fake credential that alert when touched | FAIL | Neither exists. | Add later (see blockers) |

**VPS steps (5.9).** Run these on the server as the new user, not as root:

```bash
sudo ufw default deny incoming && sudo ufw default allow outgoing
sudo ufw allow 80/tcp && sudo ufw allow 443/tcp && sudo ufw allow 22/tcp && sudo ufw enable
sudo sed -i 's/^#*PermitRootLogin.*/PermitRootLogin no/; s/^#*PasswordAuthentication.*/PasswordAuthentication no/' /etc/ssh/sshd_config && sudo systemctl restart ssh
sudo apt install -y fail2ban unattended-upgrades && sudo dpkg-reconfigure -plow unattended-upgrades
```

Then check: `sudo ufw status verbose`, and from another machine `nmap -Pn <VPS-IP>` should show only 22, 80 and 443.

## 6. Backups, logs and recovery

| # | Check | Status | Evidence | Your one thing |
|---|---|---|---|---|
| 6.1 | Nightly encrypted dump off the box, restored once | FAIL | No backup in the repo. | Use Neon's point-in-time restore (check your plan), plus a nightly `pg_dump` encrypted with `age`, stored off the VPS (MINE) |
| 6.2 | Backup role reads despite RLS | N/A | RLS is not enabled (2.3). With no RLS, the owner role dumps everything. | Recheck after any RLS change |
| 6.3 | Logs off the box; no passwords or tokens in logs; alerts on 5xx and failed webhooks | FAIL | Logs go to local json-file (`deploy/docker-compose.yml`). Nothing alerts. Tokens are not logged (checked: no `console.*` prints a token). | Ship logs to a hosted service and alert on 5xx (MINE) |
| 6.4 | Uptime check on a real endpoint | FAIL | No monitor. A good target: `GET https://<APP_DOMAIN>/api/sync/pull?table=accounts` must return 401 (MINE to set up). | Create the monitor |
| 6.5 | One-command rollback; migrations that go backwards | FAIL | `deploy/RUNBOOK.md` says check out the old commit and rebuild, which takes minutes and needs the old commit. Images are not tagged. There are no migrations, so nothing goes backwards. | Tag each image with the git SHA |
| 6.6 | Staging separate from production | FAIL | One Firebase project (`finella-dev`) and one database are the only setup in the repo. | Create a staging Neon branch and Firebase project (MINE) |

## 7. Privacy, in Indian terms

| # | Check | Status | Evidence | Your one thing |
|---|---|---|---|---|
| 7.1 | Policy matches what is stored and who sees it | **FIXED** | I rewrote `website/app/privacy/page.tsx`. It now names Firebase, the managed Postgres, Gemini (AI questions and transaction summaries) and Razorpay. It removes the claim that SMS, email and PDF import exists. | Have a lawyer read it. I could not check the legal wording. |
| 7.2 | Deletion and export work end to end; retention written down | **FIXED** (deletion), PASS (export), FIXED (retention text) | Deletion covers all 23 tables, the Firestore records and the sign-in (`website/app/api/account/delete/route.ts`, tested). Export is Backup and Restore in the app (`mobile/src/app/backup.tsx`). The retention text is in the privacy policy and the account deletion page. Backup retention is not stated (6.1). | Decide and write the backup retention period |
| 7.3 | Grievance contact and business address published | FAIL | Only `finstreak1203@gmail.com` is published. No grievance officer name and no business address. | Add a business address and a named grievance officer. Confirm with a lawyer which rules apply (MINE). |
| 7.4 | Under-18s: parental consent | FAIL | The policy says the app is not for under-18s, but there is no age check. India's DPDP Act requires verifiable parental consent before processing a child's data. | Decide: add an age question at sign-up, or block under-18s. This is your decision. |

## 8. Publish readiness

| # | Check | Status | Evidence | Your one thing |
|---|---|---|---|---|
| 8.1 | Order of deploy: migrations, env, build, release, cache | FAIL (migrations) | `deploy/RUNBOOK.md` covers env, build and release. There is no migration step because there is no migration tool. | Adopt a migration tool before the first schema change |
| 8.2 | Which commit the host builds; author tied to a GitHub account the host recognises | MINE | Your git author is `prudhviraj.gvs18`. The remote is `Prudhvi-Raj1806/FinStreak`. The host must be connected to the `Prudhvi-Raj1806` account. | Connect the host to that account |
| 8.3 | Rollback and who to tell | MINE | Rollback is in 6.5. | Name the person to tell |
| 8.4 | One-page runbook for the first hour | FIXED | See the section below. | Review it |

### First-hour runbook

**Before you start:** the deploy is green on staging, the isolation test has passed on staging, and `curl -I https://<APP_DOMAIN>/` returns 200.

**Watch for these, in order:**

1. `curl -I https://<APP_DOMAIN>/` returns 200 with HSTS, nosniff and X-Frame-Options.
2. `curl -i https://<APP_DOMAIN>/api/sync/pull?table=accounts` returns **401**, not data.
3. Sign up as a new user, add an account, sync, and confirm the row arrives in Neon.
4. Make a payment on a test plan and confirm premium shows and a `payments` document appears.
5. Watch the logs for 5xx responses and `webhook failed` lines.

**What is normal:** a few 401s from signed-out visitors. Occasional `waitlist honeypot filled` lines (bots). Some `gemini ... trying next` lines (Gemini falls over to a backup model).

**Roll back if:** any signed-out request returns data; 5xx responses go above a few per minute for 5 minutes; a payment succeeds but premium does not appear within 2 minutes; or sync writes rows to the wrong user. Roll back by rebuilding the previous image (6.5), then tell the person in 8.3.

---

## Blockers, in the order to fix them

1. **Backups and a tested restore (6.1, 6.6).** Without them one bad migration or a lost disk loses every user's data.
2. **Duplicate payments and refunds (3.5, 3.7).** Real money. A double tap grants premium twice, and a refund leaves premium on.
3. **Sign-out and password-change revocation (1.7, 1.9).** A copied token keeps working. Fix with server revoke on sign-out and on password change.
4. **Rate limits and sign-up protection (1.4, 4.5, 5.4, 5.8).** Without them, one person can run up the Gemini bill or fill the waitlist.
5. **Row level security (2.3).** A migration that turns on RLS with a policy per table. It is a schema change, so it needs your approval and a staging run first.
6. **Alerts and an uptime check (3.4, 6.3, 6.4).** You will not know a webhook or the API is down without them.
7. **Grievance contact, business address and the under-18 decision (7.3, 7.4).**
8. **Content Security Policy (5.2).** A defence against XSS, which matters because web tokens sit in IndexedDB (1.10).
9. **npm audit findings (5.7).** Website 5 high, app 22 moderate and 15 high. Many may be build tools only.
10. **Staging, migrations and image tags (6.5, 8.1).**

## Credentials

**Found in the repo or its history: none.** I searched the tracked files and every commit for private keys, database URLs with passwords, live Razorpay keys and service-account JSON. Nothing matched.

**Not secrets, but restrict them.** The Firebase web API keys (`AIza…`) appear in the removed Flutter app and in the old Flutter build (both in history). Firebase treats them as public. Restrict them to your domains in the Google Cloud console.

**Rotate only if they were ever pasted in chat, a log or a screenshot.** Where each is used:

| Secret | Used in | How to rotate without breaking the app |
|---|---|---|
| `DATABASE_URL` (Neon) | `website/lib/server/db.ts`, all sync and account routes | Create a new password in Neon, update the server env, redeploy |
| `FIREBASE_SERVICE_ACCOUNT_JSON` | `website/lib/server/firebase-admin.ts` | Create a new key in Firebase, update the env, redeploy, then delete the old key |
| `RAZORPAY_KEY_SECRET` | `website/lib/server/razorpay.ts` (orders, order lookup) | Regenerate in the Razorpay dashboard, update the env, redeploy |
| `RAZORPAY_WEBHOOK_SECRET` | `verifyWebhookSignature` | Set a new secret on the webhook in Razorpay, then update the env the same minute |
| `GEMINI_API_KEY` | `website/app/api/ai/generate/route.ts` | Create a new key in AI Studio, update the env, redeploy, then delete the old key |

## Changes in this pass

| Commit | What changed |
|---|---|
| Account deletion coverage | `website/lib/server/account-tables.ts` lists all 23 tables. The delete route uses it. Tests in `website/lib/server/__tests__/` (7, passing). `npm test` added. |
| CORS allowlist | `website/lib/server/cors.ts`: only the FinStreak sites may call the sync API from a browser. |
| Body caps and honeypot | `deploy/Caddyfile`: 3 MB request limit. Waitlist honeypot. `poweredByHeader: false` in `website/next.config.ts`. |
| Stale Flutter build removed | `website/public/app` and `website/proxy.ts` deleted. The old dashboard rewrite pointed at them. |
| Dependabot | `.github/dependabot.yml`. |
| This file | `LAUNCH.md`. |

**Verified after these changes:** website typecheck, lint, `npm test` (7 of 7) and `next build` all pass. Mobile was not changed in this pass.

## Not done in this pass

- No live URL was given, so none of the production checks ran. No sign-ups, payments or curl checks against a real domain.
- No deploy, no push to `main`, no migration, no DNS, nothing spent.
- The live two-account isolation test (2.1) has not run.

---

## Update: the ten blockers

Each blocker from the list, what changed, and what is still yours. Nothing here was pushed or deployed. Run the checks in the order the RUNBOOK gives.

| # | Blocker | Status | What changed | Still open, and who |
|---|---|---|---|---|
| 1 | Backups and a tested restore | **Tooling FIXED, not run** | `deploy/backup/backup-db.sh` (nightly `pg_dump`, encrypted with `age`, copied off-box with rclone; refuses tiny dumps). `deploy/backup/restore-test.sh` restores the newest backup into a scratch database and prints row counts; it refuses if the scratch URL is production. Runbook sections written. | **MINE:** create the age key pair and the rclone remote, add the cron line, and run the restore test once. Check whether your Neon plan already gives point-in-time restore. |
| 2 | Duplicate payments, refunds | **FIXED** | Each checkout attempt sends a purchase key. The server reserves the key in `orderKeys` and returns the same order for a repeat, and refuses a second request while the first is still being made (`website/lib/server/order-keys.ts`, `billing-rules.ts`). The app's double-tap guard uses the same key (`mobile/src/premium/PremiumCard.tsx`). `payment.refunded` ends premium when it refunds the payment that grants it, and records the refund either way (`entitlements.ts`, `webhook/route.ts`). Tested: `billing-rules.test.ts`. | **MINE:** enable the `payment.refunded` event in Razorpay. **DECIDE:** the refund policy itself. |
| 3 | Sessions after sign-out or password change | **PARTLY FIXED** | Tokens are now checked for revocation on every request (`identityFromRequest`, `verifyIdToken(token, true)`). Settings has **Sign out of all devices**, which revokes every session for the account (`/api/account/revoke-sessions`). | **DECIDE:** a normal sign-out does not revoke anything, because revoking would sign out every device. If you want that, say so. Password reset from email is handled by Firebase and does not revoke sessions; the app has no in-app password change, so that path is not covered. |
| 4 | Rate limits | **PARTLY FIXED** | Fixed-window limits in Firestore (`rate-limit.ts`, tested in `rate-limit.test.ts`): waitlist 5 per IP per hour, orders 10 per account per hour, account deletion 3 per account per hour, sign-out-everywhere 5 per account per hour. AI was already limited to 300 a day. The client address is the last `X-Forwarded-For` entry, which Caddy appends itself. | **FAIL, needs your choice:** sign-in and sign-up run in Firebase, not on our server, so our limits cannot reach them. Turn on Firebase App Check (reCAPTCHA) and Identity Platform's sign-in throttling (**MINE**). |
| 5 | Row level security | **NOT APPLIED** | `db/pending/0002_row_level_security.sql` turns on forced RLS with an owner-only policy for all 23 tables. It is tested to cover every table. The app does not yet set `app.user_id` per query, so applying it now would lock every user out. The steps are in `db/pending/README.md`. | **DECIDE and then MINE:** approve the wiring work, then run it on staging before production. |
| 6 | Alerts and uptime | **PARTLY FIXED** | `GET /api/health` returns 200 when the database answers and 503 when not, and reveals nothing else (`website/app/api/health/route.ts`). Failures are logged as one JSON line with an event name. | **MINE:** point an uptime monitor at `/api/health`, ship the container logs to a log service, and alert on the event names and on 5xx. |
| 7 | Grievance contact, address, age | **PARTLY FIXED** | Everyone must tick "I am 18 or older" before any sign-in path works: email, sign-up, Google and guest. It is checked in the browser (buttons stay disabled until ticked). | **MINE:** a named grievance officer, a business address, and a lawyer's view of which rules apply. **DECIDE:** a self-declaration is not verifiable parental consent under India's DPDP Act. If you need that, the app has to block under-18s or obtain consent from a parent. |
| 8 | Content Security Policy | **PARTLY FIXED** | Caddy sends a policy for each host (`deploy/Caddyfile`). **Dashboard: tested in a browser** against the export served with the same header. The app still renders, an injected inline script does not run, and a request to an unlisted host fails. **Website: not browser-tested.** It keeps `'unsafe-inline'` for scripts because Next.js needs it, so it does not block injected inline script. | **DECIDE:** a nonce-based policy for the website, which means changing the page rendering. Test it on staging. |
| 9 | npm audit | **PARTLY FIXED** | `npm audit fix` (non-breaking) applied. **Website: 0 production vulnerabilities.** **App: the remaining 37 are in Expo's CLI and build tooling, and in Jest.** The tool's only fixes are major downgrades (for example to Expo 52), which I did not apply. | **DECIDE:** accept the build-tooling findings until Expo updates, or schedule the upgrade. Run `npm audit` again after each Expo SDK upgrade. |
| 10 | Staging, migrations, image tags | **PARTLY FIXED** | `deploy/migrate.sh` applies `db/migrations/*.sql` once each, in a transaction, and records them. `0001_baseline.sql` matches `db/schema.sql` (tested). Each image is tagged with the commit (`finstreak/app:${APP_TAG}`), so rollback is `APP_TAG=<commit> docker compose up -d app`. The compose file validates. | **MINE:** create the staging Neon branch and Firebase project, and run `./migrate.sh --baseline 0001` once against production. |

### Checks run for this update

- Website: typecheck, lint, 15 tests (`npm test`) and the production build all pass.
- App: typecheck, lint, 244 tests and the Android bundle all pass.
- Dashboard: served with its policy, the app renders and an injected inline script is refused in the browser. The age check was also tested in the browser.
- Docker: `docker compose config` validates with a placeholder env file. **Caddy was not validated** because the Docker engine was not running on this machine.
- Not run: the backup and restore scripts, the migration runner, the live two-account isolation test, and anything against production.
