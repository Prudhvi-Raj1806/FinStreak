# APK → Expo port inventory

The APK is the Flutter build at `finella` commit `83ba34e` (APK built 2026-12-12), recovered from `01efc4e^`. This table maps each feature file to where it lives in the Expo app (`mobile/`).

Status key:
- **Ported**: built and covered by tests where the logic is pure. Not yet run on a device.
- **Partial**: the main flow exists, with a difference noted.
- **Not ported**: no Expo equivalent yet.
- **Decision**: left out on purpose, see the note.
- **Check**: not confirmed by reading the Expo code. Needs a look.

Nothing here has run on a phone or emulator. Every "Ported" row is unverified on a device.

## Auth and onboarding

| APK file | Expo location | Status | Note |
|---|---|---|---|
| `auth/presentation/login_screen.dart` | `src/auth/SignInScreen.tsx` | Partial | The headline differs slightly from the APK. |
| `auth/presentation/signup_screen.dart` | `src/auth/SignInScreen.tsx` | Check | Sign-up flow not confirmed against the APK. |
| `auth/presentation/widgets/auth_widgets.dart` | `src/auth/*` | Partial | Shared widgets folded into the auth screens. |
| `auth/presentation/profile_screen.dart` | `src/app/profile.tsx` | Ported | Google photo kept, name editable. |
| `onboarding/presentation/onboarding_welcome_screen.dart` | `src/onboarding/OnboardingFlow.tsx` | Ported | One flow file. Copy per step not all checked. |
| `onboarding/presentation/onboarding_currency_screen.dart` | `src/onboarding/OnboardingFlow.tsx` | Check | |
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
| `activity/presentation/activity_screen.dart` | `src/app/(tabs)/activity.tsx` | Ported | Transfers shown once as From → To. |
| `activity/presentation/widgets/transaction_row.dart` | `src/ui/MerchantRow.tsx` | Ported | |
| `activity/presentation/widgets/recurring_payment_card.dart` | `src/app/(tabs)/activity.tsx` (`RecurringSection`) | Ported | |
| `activity/presentation/widgets/ai_alert_row.dart` | `src/app/(tabs)/activity.tsx` (`AiAlertRow`) | Ported | |
| `transactions/presentation/new_transaction_screen.dart` | `src/app/add-transaction.tsx`, `src/import/quickAdd.ts` | Ported | Expense, income, transfer, memo, and quick add from a pasted bank message. Quick add selects an existing account. The APK also creates one when none matches. |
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
| `streak/presentation/widgets/reconcile_banner.dart` | `src/app/streak.tsx` | Check | No separate banner component found. |
| `streak/presentation/widgets/streak_recovery.dart` | `src/data/streakRecovery.ts`, `src/ui/PhoneHome.tsx` | Ported | Monthly recovery prompt on Home. |
| `streak/presentation/screens/reconcile_screen.dart` | `src/app/reconcile.tsx` | Ported | |
| `streak/presentation/screens/reconcile_success_screen.dart` | `src/app/reconcile-success.tsx` | Ported | |
| `streak/presentation/screens/reconcile_mismatch_screen.dart` | `src/app/reconcile-mismatch.tsx` | Ported | |
| `settings/presentation/settings_screen.dart` | `src/app/settings.tsx` | Ported | Expo-only items kept. |
| `settings/presentation/reset_pin_screen.dart` | `src/app/pin.tsx` | Ported | |
| `premium/presentation/premium_screen.dart` | `src/app/premium.tsx` | Ported | Razorpay checkout. Not paid-tested. |

## Imports

| APK file | Expo location | Status | Note |
|---|---|---|---|
| `pdf_import/presentation/screens/pdf_import_screen.dart` | `src/app/import-statement.tsx` | Ported | Parsers tested. Device run not done. |
| `sms_import/presentation/screens/sms_import_screen.dart` | `src/app/import-sms.tsx` | Decision | Paste flow, chosen by the user. The APK reads the SMS inbox. A true inbox reader needs READ_SMS, which Google Play restricts. |
| `email_import/presentation/screens/email_import_screen.dart` | `src/app/import-email.tsx` | Ported | Needs Gmail OAuth client IDs set, and a device run. |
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
| `core/services/gmail_auth_service.dart`, `gmail_service.dart` | `src/import/gmail/auth.ts`, `api.ts`, `query.ts` | Ported | Needs client IDs, and a device run. |
| Firestore `gmail_processed` collection | none | Replaced | Dedup uses the stored email id on each transaction instead. |

## Expo-only features (not in the APK)

Split bills, investments, savings rules, recurring bills, tags, categories, help, backup. These are kept from the earlier Expo work.

## Open items

1. **On-device checks.** No screen has run on a phone or emulator.
2. **Gmail.** Set `EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID`, `…_IOS_…` and `…_WEB_…`. The APK contains a client ID, but it has not been confirmed for this package and signing key. Google's review for the `gmail.readonly` scope is needed before public release.
3. **SMS.** Paste flow only. Inbox reading is a store-policy decision.
4. **Not ported:** nothing from the APK's screens. The budgets preview is absent from the APK's Home too. Left out on purpose: the APK's inbox SMS reader (you chose paste), and the new-accounts sheet (unused in the APK).
5. **Check:** sign-up flow, the reconcile banner, and the onboarding currency step.
