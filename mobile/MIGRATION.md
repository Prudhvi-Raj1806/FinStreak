# FinStreak rewrite (Expo + TypeScript)

Source of truth for behaviour: the Flutter app in `../finella` on `main`. Every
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
| More (menu) | `features/more/presentation/more_screen.dart` | `src/app/(tabs)/more.tsx` | Accounts, Budgets, Recurring, Goals, Investments, Categories, Tags and Reports linked; the rest listed as not ported |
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
4. **Local store:** `expo-sqlite` on the device, mirroring the server tables.
5. **Sync:** pull and push per table using `updated_at`. Last write wins. Deletes are soft (`deleted_at`).
6. **Migration of existing data:** a one-off export from Firestore per `users/{uid}` into Postgres, keyed by the same Firebase uid, run once per user on first sign-in after the switch.

## Rules for the rewrite

- Money is integer paise everywhere. Never floating point for stored amounts.
- Ids are strings (UUID). The Flutter int ids are not carried over.
- Keys for AI, payments and Gmail live on the server only. Nothing secret is bundled.
- No feature is ported without its tests.
