# FinStreak rewrite (Expo + TypeScript)

Source of truth for behaviour: the Flutter app, removed from the repo. Its last version is in git history. Every
ported module has a test that mirrors the Dart test it replaces.

## Status

| Area | Flutter source | TypeScript | Tests | State |
|---|---|---|---|---|
| Money format and parse | `core/format/money_format.dart` | `src/domain/money.ts` | `money.test.ts` | Ported |
| Date helpers | `core/date/date_math.dart` | `src/domain/dates.ts` | `dates.test.ts` | Ported |
| Spend breakdown | `features/categories/domain/spend_breakdown.dart` | `src/domain/spend.ts` | `reports_splits_tags.test.ts` | Ported |
| Split bills | `features/split/domain/split_balance.dart` | `src/domain/split.ts` | `split.test.ts` | Ported |
| Savings rules | `features/savings/domain/savings_math.dart` | `src/domain/savings.ts` | `savings.test.ts` | Ported |
| Recurring bills | `features/recurring/domain/recurring_math.dart` | `src/domain/recurring.ts` | `recurring_investments.test.ts` | Ported |
| Investments | `features/investments/domain/investment_math.dart` | `src/domain/investments.ts` | `recurring_investments.test.ts` | Ported |
| Transaction splits | `features/transactions/domain/transaction_splits.dart` | `src/domain/transactionSplits.ts` | `reports_splits_tags.test.ts` | Ported |
| Reports and CSV | `features/reports/domain/report_math.dart` | `src/domain/reports.ts` | `reports_splits_tags.test.ts` | Ported |
| Tags | `core/constants/transaction_tags.dart` | `src/domain/tags.ts` | `reports_splits_tags.test.ts` | Ported |

### Screens

| Screen | Flutter source | Rewrite | State |
|---|---|---|---|
| Tab shell (Home, Txns, FIN AI, Insights, More) | `core/router/app_router.dart` | `src/app/(tabs)/_layout.tsx` | Ported |
| Home (month totals, recent) | `features/home/presentation/home_screen.dart` | `src/app/(tabs)/index.tsx` | Simplified: no accounts, budgets or streak yet |
| Activity (search, category chips, month sections) | `features/activity/presentation/activity_screen.dart` | `src/app/(tabs)/activity.tsx` | Free-tier filters only; no AI alerts or recurring cards yet |
| Add transaction | `features/transactions/presentation/new_transaction_screen.dart` | `src/app/add-transaction.tsx` | Simplified: amount, type, category, account, payee. No tags, dates or splits yet |
| Accounts (totals, cash/bank/credit card, add with merge) | `features/accounts/presentation/accounts_screen.dart`, `viewmodel/accounts_view_model.dart` | `src/app/accounts.tsx`, `src/domain/accounts.ts` | Ported logic; no transfers yet |
| Budgets (monthly, per category, month navigation) | `features/budgets/presentation/budgets_screen.dart`, `viewmodel/budgets_view_model.dart` | `src/app/budgets.tsx`, `src/domain/budgets.ts` | Ported logic; split-aware spend not yet (no splits in the rewrite UI) |
| Recurring payments (groups by due status, mark paid, add/edit/remove) | `features/recurring/presentation/recurring_screen.dart`, `viewmodel/recurring_providers.dart` | `src/app/recurring.tsx`, `src/domain/recurring.ts` (`payBill`) | Ported; no notifications for due bills yet |
| Goals (progress, milestones, add money, remove) | `features/goals/presentation/goals_screen.dart`, `models/goal_model.dart` | `src/app/goals.tsx`, `src/domain/goals.ts` | Ported. The Flutter screen shows three hard-coded demo goals and is not copied. Progress comes from contributions. No reminders or AI tips yet |
| Investments (portfolio, allocation, holdings, SIPs) | `features/investments/presentation/investments_screen.dart`, `domain/investment_math.dart` | `src/app/investments.tsx`, `src/domain/investments.ts` | Ported. Mark paid on a SIP only moves its date on, as in the Flutter app. No charts yet |
| Categories (this month's spend, add your own, built-in list) | `features/categories/presentation/categories_screen.dart`, `domain/spend_breakdown.dart` | `src/app/categories.tsx`, `src/domain/categories.ts`, `src/domain/spend.ts` | Ported. Custom categories feed the transaction, budget and recurring forms. Renaming and icons/colours not yet |
| Tags (this month's spend, add your own) | `features/tags/presentation/tags_screen.dart`, `core/constants/transaction_tags.dart` | `src/app/tags.tsx`, `src/domain/tags.ts` | Ported. Tags can be chosen on a transaction. Edit and icons not yet |
| Reports (periods, totals, savings rate, by month, categories, merchants, CSV preview) | `features/reports/presentation/reports_screen.dart`, `domain/report_math.dart` | `src/app/reports.tsx`, `src/domain/reports.ts` | Ported logic and screen. Custom date range and PDF export not yet. CSV is shown in the app, not saved (needs the share sheet). Splits are not used yet |
| Savings (round-up and monthly rules, sweeps, no-spend days, streak) | `features/savings/presentation/savings_screen.dart`, `domain/savings_math.dart` | `src/app/savings.tsx`, `src/domain/savings.ts` | Ported. Rules run when you press "Check for savings now", not in the background. The Flutter app's notifications and the rule edit screen are not ported |
| Split bills (friends, groups, expenses, balances, suggested payments, record payment) | `features/split/presentation/*`, `domain/split_balance.dart` | `src/app/split/index.tsx`, `src/app/split/[id].tsx`, `src/domain/split.ts` | Ported. Import from contacts, editing expenses and undoing a payment not yet. Equal splits only, as the domain logic has |
| Loans (EMIs, paid-off progress, interest left, monthly reconciliation) | `features/loans/presentation/*`, `viewmodel/loans_view_model.dart` | `src/app/loans/index.tsx`, `src/app/loans/[id].tsx`, `src/domain/loans.ts` | Ported. Editing a loan, EMI payment history and the loan-closing flow not yet |
| Settings (about, erase data, list of features not in the rewrite yet) | `features/settings/presentation/settings_screen.dart` | `src/app/settings.tsx`, `src/data/reset.tsx` | Partly ported. Only "erase data" works, and it clears the in-memory ledger. Profile, sign-out, PIN, biometrics, SMS/email/PDF input, bank sync, AI alerts, notifications, dark mode and premium are listed as not yet |
| More (menu) | `features/more/presentation/more_screen.dart` | `src/app/(tabs)/more.tsx` | Every More item links to a screen |
| FIN AI, Insights | various | placeholders | Not ported |

The screens read from an in-memory store (`src/data/transactions.tsx`). Nothing is
saved yet. The data layer will replace it.

Not started: data layer, remaining screens, SMS and email import, PDF parsing,
Gmail sync, notifications, payments, AI, auth, settings, onboarding, Finsco score.

## Decisions

1. **Auth stays on Firebase.** Users keep their existing accounts and logins.
2. **Data moves to Postgres.** Schema: `db/schema.sql`, applied to Neon project `finstreak` (id `twilight-dream-86447725`, region `aws-ap-southeast-1`, org `org-rough-dust-51185141`). All 22 tables were created and checked.
   - Neon was chosen as a plain Postgres service. Supabase would add an auth layer we would not use.
   - Connection strings are not stored in this repo. Read them from Neon when wiring the server.
3. **Data API:** Next.js routes in `website/` verify the Firebase ID token with `firebase-admin` and read and write Postgres. The device never talks to Postgres directly.
   - Built: `website/app/api/sync/pull` (GET `?table=&since=`) and `website/app/api/sync/push` (POST `{table, rows}`), with the synced tables and columns listed in `website/lib/server/sync-tables.ts`.
   - Writes are last-write-wins: a row updates only when it belongs to the same user and is not newer than the stored copy. Verified against the Neon project with a test user (newer write applied, stale write ignored, other user's write ignored, test rows removed).
   - Needs `DATABASE_URL` (Neon) and `FIREBASE_SERVICE_ACCOUNT_JSON` set on the server. Not set anywhere yet.
   - Not synced yet: `savings_sweeps`, `split_group_members`, `sync_devices` (no `updated_at`).
   - Pull pages by `updated_at` only, so rows sharing one timestamp across a page boundary can be missed. Fix with a tie-break on the primary key before the device relies on it.
4. **Local store:** `expo-sqlite` on the device, mirroring the server tables.
5. **Sync:** pull and push per table using `updated_at`. Last write wins. Deletes are soft (`deleted_at`).
   - Built in `mobile/src/sync`: `store.ts` (local copy with dirty flags, in-memory for now), `engine.ts` (push dirty rows, then pull with a 1-second overlap and paging), `transport.ts` (HTTP client for `/api/sync`, sends the Firebase ID token), `mapping.ts` (accounts and transactions), `ids.ts` (UUIDs, Math.random for now).
   - Tested with a fake server that follows the website's rules: 11 tests covering push, failed push, pull, conflicts both ways, paging over 1,200 rows, and two devices converging.
   - Wired to sign-in (`src/sync/SyncProvider.tsx`): mounted for each signed-in user with its own store. Syncs on sign-in, once a minute, when the app comes to the foreground, and on "Sync now" in Settings. Uses the signed-in user's ID token. Needs `EXPO_PUBLIC_API_BASE_URL` (see `.env.example`); without it sync shows as off.
   - The ledger keeps these in the sync store, not React state: accounts, transactions, budgets, recurring bills, goals and goal contributions, investment holdings and SIPs, custom categories and tags, savings rules and loans. Every write goes to the store and bumps `sync.revision`, and screens re-read. Deletes are soft (`deleted_at`) so they sync. Row shapes are in `src/sync/entities.ts`, with round-trip tests.
   - Sync order keeps the server's foreign keys satisfied: accounts, categories, tags, goals, goal_contributions, budgets, recurring_bills, savings_rules, loans, investment_holdings, investment_sips, then transactions.
   - Savings sweeps are synced now. `savings_sweeps` got an `updated_at` column (applied to the Neon project and in `db/schema.sql`), and it keys on the sweep key. Each sweep's goal contribution gets an id derived from the sweep key (`contributionIdFor` in `src/sync/sweeps.ts`), so two devices that record the same sweep write the same rows and the server keeps one copy. A test runs two devices that sweep before syncing and checks there is one sweep and one contribution.
   - Split bills sync too: friends, groups, expenses and settlements. Group members moved onto `split_groups.member_ids` (an array column on the Neon project and in `db/schema.sql`), so membership has an `updated_at` and syncs with the group. `split_group_members` is no longer used. Friend ids are UUIDs now, because `split_friends.id` is a uuid column. Sync order: friends, groups, expenses, settlements.
   - Nothing the ledger keeps is in React state only any more. The remaining gap is that none of this has run on a device or against the live API.
   - The local store is now expo-sqlite on phones (`src/sync/sqlite-store.ts`, opened by `open-store.native.ts`), one database file per user (`sync-<uid>.db`). It survives restarts, and the sync cursor is kept with it. On the web (and if the database cannot be opened) it falls back to memory (`open-store.ts`), and Settings says which one is in use.
   - Tested: 16 tests run the same store checks against the memory store and against SQLite (Node's built-in SQLite stands in for expo-sqlite in tests). The Android bundle exports with expo-sqlite; the web bundle exports with the memory store.
   - Still blocking real use: the server env is not set; no run on a device or against the live API, since that needs the Firebase config and a deployed API. Ledger data for bills, budgets, goals and other tables is still in React state and is lost on restart.
7. **Sign-in in the app (built):** Firebase JS SDK in `mobile/src/auth`. Email and password sign-in, account creation, password reset, guest (anonymous) sign-in and sign-out. The sign-in screen replaces the app until someone is signed in, and each user gets a fresh ledger. The session is kept in AsyncStorage on the phone and in the browser on the web.
   - Config comes from `EXPO_PUBLIC_FIREBASE_*` (see `mobile/.env.example`). Without them the screen shows that sign-in is not set up and the buttons stay off.
   - Not built: Google sign-in. The Flutter app uses it. It needs OAuth client IDs and a native build, so it needs your setup first.
   - Tested: config, error messages, input checks and the gate logic (unit tests). Not tested against the live Firebase project, since that needs the config values and a real account.
6. **Migration of existing data:** a one-off export from Firestore per `users/{uid}` into Postgres, keyed by the same Firebase uid, run once per user on first sign-in after the switch.

## Rules for the rewrite

- Money is integer paise everywhere. Never floating point for stored amounts.
- Ids are strings (UUID). The Flutter int ids are not carried over.
- Keys for AI, payments and Gmail live on the server only. Nothing secret is bundled.
- No feature is ported without its tests.

## Parity with both release APKs

Inventory from the two APKs (Flutter release builds, read from `libapp.so`):
`app-release-9.apk` is the reference; `finella-release.apk` is the older Flutter build.
Every feature folder in either build is listed below with its state in the rewrite.

| Feature folder (APK) | Where it is | Rewrite state |
|---|---|---|
| auth (email, Google, phone OTP) | both | Email and guest only. Google and phone OTP not built |
| onboarding | reference | Not built |
| home / overview | both | Ported (Overview, phone and web) |
| streak (reconcile, calendar, streak screen) | reference | Reconcile and R-Streak card built. Streak screen, premium recovery not built |
| finsco | finella | Not built (needs loans, learning and budget reviews too) |
| activity (filters sheet, AI alert rows) | both | Search and category filters only. Filter sheet and AI alerts not built |
| transactions (new transaction, tag sheet, split transaction) | both | Simplified add. Tag sheet and split-a-transaction not built |
| accounts (new accounts detected sheet) | reference | Add and merge built. Detected-accounts sheet not built |
| budgets (category detail) | reference | Monthly budgets built. Category detail not built |
| categories, tags | both | Built. Editing not built |
| recurring | both | Built |
| goals | both | Built |
| investments | both | Built |
| savings (money saving screen, rules edit) | reference | Rules and sweeps built. Money saving screen not built |
| split (friends, groups, add expense, settle up) | reference | Built. Device contacts import not built |
| reports (CSV, PDF export) | reference | Built. PDF export not built |
| loans | finella | Built. Editing and EMI payment history not built |
| ai (FIN AI chat) | reference | Placeholder |
| insights (budget alert detail) | reference | Placeholder |
| email_import, sms_import, pdf_import | reference | Not built |
| premium (paywall, payments) | reference | Not built |
| settings (profile, PIN, biometrics, notifications) | reference | Partly built. Profile, PIN, biometrics, notifications not built |
| more | reference | Built |

Other gaps to track: Google sign-in and phone OTP need OAuth and phone auth set up in Firebase; FIN AI and insights need the Gemini key on the server; payments need the Razorpay keys.
