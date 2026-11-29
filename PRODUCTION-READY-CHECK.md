# Production Ready Check — by Quality Clouds

_Heuristic production-readiness assessment of FinStreak (Flutter app + Next.js payments/AI backend). Generated 2026-11-29._

**Overall score: 83 / 100**

> A genuinely well-architected app with a secure, server-authoritative payments and entitlement backend; what's missing is operational hardening — no CI, no documented config, and no timeouts on server-to-vendor calls.

## Pillar scores

| Pillar | Score | What drove it |
|---|---:|---|
| Security | 95 | All secrets server-side via env; HMAC signature verification with timing-safe compare; server decides prices; tight default-deny Firestore rules. |
| Performance | 89 | Clean linear parsers, pooled admin SDK, bounded prompts — but **no timeouts** on server `fetch` to Razorpay/Gemini. |
| Maintainability | 80 | Consistent feature-first structure, lint configured, named constants — but a few 1,000+ line files, a stub website README, and the money path is untested. |
| Manageability | 63 | Env-based config and locked dependencies — but no `.env.example`, no CI, no error tracking. |
| Scalability | 88 | Stateless serverless + Firestore, per-user AI quota, idempotent webhook — Razorpay calls lack retry/backoff. |

## Top findings

### 1. Server-to-vendor calls have no timeout
**Where:** `website/lib/server/razorpay.ts` (`createOrder`, `fetchOrder`), `website/app/api/ai/generate/route.ts:43`

**What breaks and when:** Every call the backend makes to Razorpay and to Gemini uses a plain `fetch` with no timeout. Node's `fetch` waits indefinitely, so if Razorpay or Google is slow or hanging, your checkout and AI functions hang too — right up to the platform's hard kill limit — tying up serverless capacity and leaving users staring at a frozen "paying…" spinner during exactly the moments (vendor incidents) when you most need to fail fast.

**How to fix it:** Add `signal: AbortSignal.timeout(10_000)` to each server `fetch`, and a short retry-with-backoff on the idempotent order lookups.

### 2. No example configuration or documented environment variables
**Where:** `website/` (no `.env.example`), `website/README.md` is the default `create-next-app` stub

**What breaks and when:** The backend needs `RAZORPAY_KEY_ID/SECRET/WEBHOOK_SECRET`, `FIREBASE_SERVICE_ACCOUNT_JSON`, `GEMINI_API_KEY`, `AI_DAILY_LIMIT`, and the app needs `PAYMENTS_API_BASE` — none of this is written down anywhere. A fresh deploy (or a new teammate) can ship a build where payments or AI silently don't work, with no error that says "you forgot a variable."

**How to fix it:** Add `website/.env.example` listing every variable (names only, no values) and a real "Deploy" section in the README.

### 3. No continuous integration
**Where:** no `.github/workflows/` (or any CI) in the repo

**What breaks and when:** You have 10 Dart tests covering the SMS/email/PDF parsers and FinScore, plus lint configs — but nothing runs them automatically. A broken parser or a regression in the payment logic can be merged and shipped because the only thing standing between a bad commit and release is someone remembering to run the tests locally.

**How to fix it:** Add a GitHub Actions workflow that runs `flutter analyze` + `flutter test`, and `npm run lint` + `next build` on every push/PR.

### 4. `.env` is bundled into the shipped mobile app as an asset
**Where:** `finella/pubspec.yaml:58` (`- .env` under assets), `finella/lib/main.dart:77`

**What breaks and when:** Right now that file only carries the API base URL, which is harmless — but it's declared as an app asset, meaning its entire contents are packaged inside the APK/IPA that every user downloads, and the comment above the loader still calls it "the Gemini API key (and any other secrets)." The day someone takes that comment at face value and drops a real key in there, it ships to every device, where anyone can unzip the app and read it.

**How to fix it:** Keep only non-secret config in the bundled file (prefer `--dart-define` for the base URL), and update the stale "secrets" comment so no one is invited to add a key there.

### 5. The payments/AI backend has no tests
**Where:** `website/` has no test files; `finella/test/` covers only the app-side parsers

**What breaks and when:** The most sensitive code you have — signature verification, order-ownership checks, and the idempotent "grant premium" transaction — is the money path, and it has zero automated coverage. A future refactor of `verifyPaymentSignature` or `grantPremium` could double-grant, under-grant, or break idempotency (so a retried webhook extends a subscription twice) and nothing would catch it.

**How to fix it:** Add unit tests for `verifyPaymentSignature`, the `order.notes.uid === uid` check, and `grantPremium` idempotency (same `paymentId` processed twice → granted once).

## Coverage statement

Assessed roughly 40 of about 150 hand-written source files, concentrating on the money path (the three Razorpay routes, `razorpay.ts`, `entitlements.ts`), authentication (`auth.ts`, `firebase-admin.ts`, Gmail OAuth), the AI proxy, the Firestore security rules, both dependency manifests, and the largest Flutter services. Excluded: generated code (`app_database.g.dart`, ~9k lines), platform scaffolding (android/ios/macos), image/font assets, and `node_modules/`. The Flutter UI layer (screens/widgets) was sampled, not read exhaustively.

---

> This is a heuristic estimate produced by your coding agent, not a Quality Clouds Hub scan. Results can vary between runs. A real Quality Clouds Hub scan validates versioned deterministic rules combined with more advanced AI-powered validators, and produces an auditable, comparable score.

Want the real thing? The Quality Clouds Hub scan runs versioned deterministic rules combined with more advanced AI-powered validators, tracks your score over time, and is free to start: **https://portal.qualityclouds.ai**
