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

Not started: data layer, screens, SMS and email import, PDF parsing, Gmail sync,
notifications, payments, AI, auth, settings, onboarding, Finsco score.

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
