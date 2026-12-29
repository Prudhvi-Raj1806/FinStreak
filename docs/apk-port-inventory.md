# APK → Expo port inventory

> **This is not a comparison with `app-release-9.apk`.** It was written from the old source in git, which is close to `finella-release.apk`. `app-release-9.apk` is a different version with 38 more code files. For what is left from both APKs, see [apk-gap-2026-12-29.md](apk-gap-2026-12-29.md).

The APK is the Flutter build at `finella` commit `83ba34e` (APK built 2026-12-12), recovered from `01efc4e^`. This table maps each feature file to where it lives in the Expo app (`mobile/`).

Status key:
- **Ported**: built and covered by tests where the logic is pure. Not yet run on a device.
- **Partial**: the main flow exists, with a difference noted.
- **Not ported**: no Expo equivalent yet.
- **Decision**: left out on purpose, see the note.
- **Check**: not confirmed by reading the Expo code. Needs a look.

On an Android 16 emulator, only sign-in, the PIN lock and the Home, Txns, Insights and More tabs (with an empty account) have been seen. Every other "Ported" row is unverified on a device. On 29 December 2026 these were run in the web build at phone size, with a stand-in session: setup, PIN lock, quick add, transaction details, edit and delete, SMS import, Accounts, Profile, Settings, Insights, More and reconcile.

## Auth and onboarding

| APK file | Expo location | Status | Note |
|---|---|---|---|
| `auth/presentation/login_screen.dart` | `src/auth/SignInScreen.tsx` | Ported | Same heading and subtitle. Adds the 18+ checkbox and guest sign-in. |
| `auth/presentation/signup_screen.dart` | `src/auth/SignInScreen.tsx` | Ported | First name, last name, phone, email, password and confirm. The phone number stays on the device: the server has no field for it. Sign-up goes straight into the app. The APK returns to the login screen. |
| `auth/presentation/widgets/auth_widgets.dart` | `src/auth/*` | Partial | Shared widgets folded into the auth screens. |
| `auth/presentation/profile_screen.dart` | `src/app/profile.tsx` | Ported | First name, last name, email and phone. All but the email can be edited, and the Google photo is kept. |
| `onboarding/presentation/onboarding_welcome_screen.dart` | `src/onboarding/OnboardingFlow.tsx` | Ported | One flow file. Copy per step not all checked. |
| `onboarding/presentation/onboarding_currency_screen.dart` | `src/onboarding/OnboardingFlow.tsx` | Ported | The choice is saved but amounts stay in ₹, as in the APK. The screen says so. |
| `onboarding/presentation/onboarding_add_account_screen.dart` | `src/onboarding/OnboardingFlow.tsx` | Ported | |
| `onboarding/presentation/onboarding_create_pin_screen.dart` | `src/onboarding/OnboardingFlow.tsx`, `src/app/pin.tsx` | Ported | |
| `onboarding/presentation/onboarding_confirm_pin_screen.dart` | `src/onboarding/OnboardingFlow.tsx`, `src/app/pin.tsx` | Ported | |

## Home and navigation

| APK file | Expo location | Status | Note |
|---|---|---|---|
| `home/presentation/home_screen.dart` | `src/ui/PhoneHome.tsx` | Ported | FinScore, accounts, net worth, R-Streak calendar. |
| `home/presentation/widgets/budgets_preview.dart` | none | Matches APK | The APK's Home no longer shows it: the section is commented out under "MOVED OFF HOME". The Expo Home matches. |
| `home/presentation/web/web_overview_screen.dart` | `src/ui/WebOverview.tsx` | Ported | Desktop overview. |
| `more/presentation/more_screen.dart` | `src/app/(tabs)/more.tsx` | Ported | Includes the import entries. |

## Transactions

| APK file | Expo location | Status | Note |
|---|---|---|---|
| `activity/presentation/activity_screen.dart` | `src/app/(tabs)/activity.tsx` | Ported | Transfers shown once as From → To. A row opens its details. |
| `shared/widgets/transaction_detail_sheet.dart` | `src/ui/TransactionDetailSheet.tsx` | Ported | Details, category change, edit and delete. Deleting a transfer removes both rows. |
| `activity/presentation/widgets/transaction_row.dart` | `src/ui/MerchantRow.tsx` | Ported | |
| `activity/presentation/widgets/recurring_payment_card.dart` | `src/app/(tabs)/activity.tsx` (`RecurringSection`) | Partial | Bills and imported auto-debits. The APK also has a store for UPI mandates, but its SMS parser drops mandate setups before they reach it. |
| `activity/presentation/widgets/ai_alert_row.dart` | `src/app/(tabs)/activity.tsx` (`AiAlertRow`) | Ported | |
| `transactions/presentation/new_transaction_screen.dart` | `src/app/add-transaction.tsx`, `src/import/quickAdd.ts` | Ported | Expense, income, transfer, memo, and quick add from a pasted bank message. Quick add selects the bank's account, or adds one when there is none. The same form edits a transaction. |
| `transactions/presentation/category_picker_sheet.dart` | `src/app/add-transaction.tsx` (`PickerSheet`), `src/ui/categoryCatalog.ts` | Ported | |
| `transactions/presentation/new_category_sheet.dart` | `src/app/categories.tsx` | Ported | |
| `transactions/presentation/widgets/bank_selector_sheet.dart` | `src/app/add-transaction.tsx` (account `PickerSheet`) | Partial | Account picker with bank logos, not a dedicated sheet. |
| `transactions/presentation/widgets/tag_selector_sheet.dart` | `src/app/add-transaction.tsx` (`PickerSheet`) | Ported | |
| `transactions/presentation/widgets/bank_logo.dart` | `src/ui/bankLogos.ts` | Ported | |

## Accounts, budgets, goals, loans, insights

| APK file | Expo location | Status | Note |
|---|---|---|---|
| `accounts/presentation/accounts_screen.dart` | `src/app/accounts.tsx` | Ported | |
| `accounts/presentation/widgets/new_account_sheet.dart` | `src/ui/NewAccountSheet.tsx` | Ported | |
| `budgets/presentation/budgets_screen.dart` | `src/app/budgets.tsx` | Ported | |
| `budgets/presentation/widgets/new_budget_sheet.dart` | `src/ui/BudgetSheet.tsx` | Ported | |
| `goals/presentation/goals_screen.dart` | `src/app/goals.tsx` | Ported | |
| `goals/presentation/widgets/goal_card.dart` | `src/ui/GoalCard.tsx` | Ported | |
| `goals/presentation/widgets/milestone_badge.dart` | `src/ui/MilestonePopup.tsx` | Ported | |
| `goals/presentation/widgets/milestone_popup.dart` | `src/ui/MilestonePopup.tsx`, `src/ui/Confetti.tsx` | Ported | Confetti is an `Animated` burst, not the `confetti` package. |
| `goals/presentation/widgets/premium_ai_card.dart` | `src/ui/PremiumAiCard.tsx`, `src/ui/GoalCard.tsx` | Ported | The APK's tip strings are demo data in a mock provider, so no real goal has one. The card shows only when a goal has a tip, as in the APK. |
| `loans/presentation/loans_screen.dart` | `src/app/loans/index.tsx` | Ported | |
| `loans/presentation/loan_detail_screen.dart` | `src/app/loans/[id].tsx` | Ported | |
| `loans/presentation/loan_reconcile_screen.dart` | `src/app/loans/[id].tsx` | Ported | Folded into the detail screen. |
| `loans/presentation/widgets/add_loan_sheet.dart` | `src/ui/LoanFormSheet.tsx` | Ported | |
| `loans/presentation/widgets/loan_card.dart` | `src/ui/LoanCard.tsx` | Ported | |
| `insights/presentation/insights_screen.dart` | `src/app/(tabs)/insights.tsx` | Ported | |
| `finsco/*` (FinScore) | `src/app/finscore.tsx`, `src/data/finScore.ts` | Ported | |

## AI, streak, settings, premium

| APK file | Expo location | Status | Note |
|---|---|---|---|
| `ai/presentation/finella_ai_screen.dart` | `src/app/(tabs)/ai.tsx` | Ported | Calls the server AI route. |
| `ai/presentation/ai_chat_screen.dart` | `src/app/ai-chat.tsx` | Ported | |
| `ai/presentation/ai_alerts_screen.dart` | `src/app/ai-alerts.tsx` | Ported | |
| `streak/presentation/streak_screen.dart` | `src/app/streak.tsx` | Ported | |
| `streak/presentation/widgets/reconcile_banner.dart` | none | Matches APK | The APK's Home has it commented out. |
| `streak/presentation/widgets/streak_recovery.dart` | `src/data/streakRecovery.ts`, `src/ui/PhoneHome.tsx` | Ported | Monthly recovery prompt on Home. |
| `streak/presentation/screens/reconcile_screen.dart` | `src/app/reconcile.tsx` | Ported | |
| `streak/presentation/screens/reconcile_success_screen.dart` | `src/app/reconcile-success.tsx` | Ported | |
| `streak/presentation/screens/reconcile_mismatch_screen.dart` | `src/app/reconcile-mismatch.tsx` | Ported | |
| `settings/presentation/settings_screen.dart` | `src/app/settings.tsx` | Ported | Push Notifications controls the 9 PM reminder. Biometric Unlock and Manual Entry have an effect here; in the APK they only save a value. WhatsApp and alert frequency are saved only, as in the APK, and say so. Bank Sync says "Soon"; the APK's row does nothing. |
| `settings/presentation/reset_pin_screen.dart` | `src/app/pin.tsx` | Ported | |
| `premium/presentation/premium_screen.dart` | `src/app/premium.tsx` | Ported | Razorpay checkout. Not paid-tested. |

## Imports

| APK file | Expo location | Status | Note |
|---|---|---|---|
| `pdf_import/presentation/screens/pdf_import_screen.dart` | `src/app/import-statement.tsx` | Ported | Parsers tested. Device run not done. |
| `sms_import/presentation/screens/sms_import_screen.dart` | `src/app/import-sms.tsx` | Decision | Paste flow, chosen by the user. The APK reads the SMS inbox. A true inbox reader needs READ_SMS, which Google Play restricts. |
| `email_import/presentation/screens/email_import_screen.dart` | `src/app/import-email.tsx` | Ported | Reads the financial year so far (from 1 April) by the owner's choice. The APK read the newest 25 emails of the last 90 days. Needs a device run. |
| `email_import/presentation/widgets/new_accounts_detected_sheet.dart` | none | Not ported | Defined in the APK but never used. |
| `core/services/sms_realtime_service.dart`, `sms_capture.dart`, `sms_service.dart` | none | Decision | Live SMS listener and inbox capture. Tied to the inbox decision above. |

## Parsers and services (not screens)

| APK file | Expo location | Status | Note |
|---|---|---|---|
| `core/services/sms_parser_service.dart` | `src/import/parsers/sms.ts` | Ported | 21 tests from the APK's fixtures. |
| `core/services/email_parser_service.dart` | `src/import/parsers/email.ts` | Ported | 15 tests from the APK's fixtures. |
| `core/parser/icici_parser.dart`, `icici_statement_extractor.dart` | `src/import/parsers/icici*.ts` | Ported | |
| `core/parser/axis_parser.dart` | `src/import/parsers/axis.ts` | Ported | |
| `core/services/pdf_statement_service.dart` | `src/import/pdfText.ts`, `src/app/import-statement.tsx` | Ported | pdf.js 3.x, not Syncfusion. |
| `core/services/transaction_intake.dart` | `src/domain/intake.ts`, `src/data/transactions.tsx` (`importParsed`) | Ported | Dedup and account linking. |
| `core/services/category_classifier.dart` | `src/domain/categoryClassifier.ts`, `src/domain/merchantRules.ts` | Ported | 1,057 live rules. |
| `core/services/gmail_auth_service.dart`, `gmail_service.dart` | `src/auth/google.native.ts`, `src/auth/google.ts`, `src/import/gmail/auth.ts`, `api.ts`, `query.ts`, `read.ts` | Ported | `read.ts` is new: it reads every matching email at up to 90 a minute, because Gmail allows 100 full emails a minute per user. Needs a device run. |
| `core/services/notification_service.dart` | `src/reminders/` | Ported | The 9 PM reminder, in the phone's own time zone (the APK uses IST). The alert for a captured SMS goes with the live SMS listener, which is left out. |
| Firestore `gmail_processed` collection | none | Replaced | Dedup uses the stored email id on each transaction instead. |

## Features not in the old source

Split bills, investments, savings rules, recurring bills, tags, categories, help and backup are not in the git source. The first six are in `app-release-9.apk`.

## Open items

1. **On-device checks.** On an Android 16 emulator on 2026-12-29: Google sign-in works, the PIN lock covers the app after leaving it, and Home, Txns, Insights and More open without errors on an empty account. Still open: every other screen, adding and importing transactions, Gmail import, payments, the reminder, biometrics and dark mode. Nothing has run on an iPhone.
2. **Google on phones (sign-in and Gmail import).** Phones use Google's own account picker, as the APK does. Android needs the web client ID in the build, and an Android client in the `finella-dev` Google project for `com.finstreak.app` with the SHA-1 of the key that signs the build. The client for the EAS builds was created on 2026-12-29. Google Play signs with its own key, so the store version needs one more client with Play's SHA-1. iPhone needs an iOS client for `com.finstreak.app` and `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID`. The Google project is in "Testing", so only its listed test users can use Gmail import. Publishing it, and Google's review for the `gmail.readonly` scope, are needed before public release.
3. **SMS.** Paste flow only. Inbox reading is a store-policy decision.
4. **Left out on purpose:** the APK's inbox SMS reader and live SMS capture (paste was chosen), and the new-accounts sheet (unused in the APK).
5. **New native modules.** `expo-notifications` and `expo-local-authentication` need a new app build. The reminder and biometric unlock are tested with stand-ins only.
