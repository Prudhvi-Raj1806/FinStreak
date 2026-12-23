# FinStreak mobile: Play Store release check

Checked on 2026-12-22 against the code in `mobile/`, the exported Android JS bundle, and an Android project generated with `expo prebuild` in a scratch copy. No store upload, signing change, schema change or data deletion was done.

**What the app is:** Expo SDK 58 with React Native 0.88, the new architecture and Hermes (from the generated `gradle.properties`). Expo Router. Local data in SQLite (`expo-sqlite`), synced to the website API at `https://www.finstreak.app`. Sign-in with Firebase Auth. Premium is bought through Razorpay.

Status key: **PASS** (evidence given), **FIXED** (changed in this pass), **FAIL** (wrong, fix given), **MINE** (only you can do it), **OPEN** (could not verify here), **N/A**.

## 1. Table

| # | Check | Status | Evidence | Your action |
|---|---|---|---|---|
| 1a | Keystore location, backup, passwords out of repo | MINE | No `.jks`/`.keystore`/`.p12` in the repo. The generated `android/app/build.gradle` release type points at `signingConfigs.debug` by default; EAS replaces that with its own credentials at build time. | Run `npx eas-cli credentials` and back up the upload key. Enrol in Play App Signing. Losing the upload key means a Play support reset. |
| 1b | Release from a tagged commit, no debug flag, no staging URL, no test credentials | FAIL | No git tags exist. `eas.json` production uses `https://www.finstreak.app`, which is correct. | Tag the release commit, e.g. `git tag v1.0.0`, after the blockers below are fixed. |
| 1c | Release bundle grep for `sk_`, `secret`, `password`, `token`, `private` | PASS (JS only) | Exported Android JS bundle scanned. One `sk_` hit is inside `never_ask_again`. The `secret`, `password`, `token` and `private` hits are library code (Firebase Auth, Ionicons names). No key values. Native `.so` and `.dex` not scanned. | OPEN for native libraries: unzip the signed `.aab` and run the same grep. |
| 1d | Version code increments and name matches the announcement | OPEN | `app.json` has `version` `1.0.0` and `versionCode` `1`. `eas.json` production has `autoIncrement: true` and `appVersionSource: remote`, so EAS sets the code. A scratch prebuild wrote `versionName "1.0"`, which does not match `1.0.0`. | Confirm the version name on the first EAS build. Pick the announced name before uploading. |
| 1e | Minify and shrink on, with a tested config | PASS (config) / OPEN (tested) | The generated `gradle.properties` has `android.enableMinifyInReleaseBuilds=true`. `enableShrinkResourcesInReleaseBuilds` is not set, so shrinking is off. | Decide whether to turn on shrinking. Then run a release build on a device and check it starts. |
| 2a | Permissions requested, where, and what happens on denial | FIXED (2 of 4) | Generated manifest lists INTERNET (used), VIBRATE (no code uses it, OPEN), SYSTEM_ALERT_WINDOW (unused, now blocked), READ_EXTERNAL_STORAGE and WRITE_EXTERNAL_STORAGE (unused, from transitive `expo-file-system`, now blocked). | Confirm VIBRATE can be removed once Razorpay's manifest is checked. Denial behaviour is N/A: the app asks for no runtime permission. |
| 2b | Background location | N/A | No location code. | None. |
| 2c | Data Safety mapped to actual collection | MINE | See "Data Safety draft" below. | Copy the answers into the console. |
| 2d | Live privacy policy URL | PASS (page) / MINE (live) | `website/app/privacy/page.tsx` exists with sections for collection, use, storage, retention, rights, children and contact. | Confirm `https://www.finstreak.app/privacy` is live and linked from the Play listing. |
| 2e | In-app account deletion and web deletion URL | PASS | In-app: `src/app/settings.tsx` "Delete account". Server: `website/app/api/account/delete/route.ts` deletes sync rows, Firestore profile and billing, and the Firebase user. Web: `website/app/account-deletion/page.tsx`. Payment records are kept, and the policy says so. | None. |
| 2f | Content rating and target audience | MINE | Not in code. | Answer the questionnaire honestly. The app is for adults managing their own money, so do not target children. |
| 3a | Tokens in Keystore or Keychain, not plain storage | FAIL | `src/auth/firebase.ts:37-41` stores the Firebase session with `getReactNativePersistence(AsyncStorage)`. AsyncStorage is unencrypted on disk. | Move the Firebase session to `expo-secure-store`, with a chunking adapter because SecureStore caps each value at about 2 KB. Test that sign-in survives a restart. |
| 3b | No personal data in plain files, logs, crash reports or lock-screen notifications | PASS (logs) / OPEN (data) | No `console.*` calls in `src/` outside tests. No notification code. The SQLite store is unencrypted on the device (`src/sync/open-store.native.ts:22`). | Decide whether to encrypt the local store (e.g. SQLCipher). Otherwise rely on device encryption and state it. |
| 3c | Cleartext off, no self-signed certificates, no certificate bypass | PASS | No `usesCleartextTraffic`, `rejectUnauthorized`, `allowInsecure` or `checkServerTrusted` in `src`, `app.json` or `eas.json`. Every host is `https`. | None. |
| 3d | Screenshot protection on money screens | MINE | No `FLAG_SECURE` or `expo-screen-capture`. | Decide. Protecting money screens needs `expo-screen-capture`, which is an extra native module. |
| 3e | Rooted-device decision | MINE | No root or jailbreak check. | Decide: allow with a warning, or refuse. The app has no code for either. |
| 3f | Auth-adjacent local data: PIN | OPEN | PIN is stored as a salted SHA-256 hash in AsyncStorage (`src/auth/PinLock.tsx:33-34, 83`), not plaintext. | Move the PIN record to SecureStore with the tokens. |
| 4a | Exported components are intentional | OPEN | Generated manifest: `MainActivity` is `exported="true"` (needed for the launcher). Components added by libraries are merged at build time and are not in the prebuild output. Razorpay adds `com.razorpay.CheckoutActivity`. | Read the merged manifest from the first EAS build (`app/build/outputs/…/AndroidManifest.xml`). Set any unneeded component to `exported="false"`. |
| 4b | Deep links validate parameters and check authorisation | PASS | Scheme `finstreak` (`app.json`). Routes such as `split/[id]` and `loans/[id]` read only the local store. The PIN lock covers the whole Stack: while locked, routes are not mounted (`src/auth/PinLock.tsx`, `src/app/_layout.tsx`). A deep link cannot open a screen past the lock. | None. |
| 4c | WebView restricted | N/A | No WebView in the code. | None. |
| 4d | Push tokens tied to user, removed on logout, no secret in payload | N/A | No push code. | None. |
| 5a | Digital goods through Play Billing | FAIL (blocker) | `src/premium/checkout.native.ts` sells monthly and yearly premium through Razorpay in the Android app. Google Play requires Play Billing for digital goods and subscriptions. | Decide. Either add Play Billing for Android premium, or hide the purchase on Android until it exists. The web checkout is not affected. |
| 5b | Purchases verified server-side, fulfilment idempotent | PASS (Razorpay path) | `website/app/api/razorpay/verify/route.ts`: checks the signature (`verifyPaymentSignature`), checks `order.notes.uid === uid`, then `grantPremium` in `website/lib/server/entitlements.ts`, which does nothing if the payment id was already processed. Covered by `src/premium/__tests__/billing.test.ts`. | Repeat this check once Play Billing is in place, with the purchase token. |
| 5c | Flow survives the app being killed mid-payment | PASS (code) / MINE (setup) | `website/app/api/razorpay/webhook/route.ts:19-34` grants premium on `payment.captured`, using the same idempotent `grantPremium`. A non-2xx reply makes Razorpay retry (line 38). | Register the webhook URL and `RAZORPAY_WEBHOOK_SECRET` in the Razorpay dashboard. Without that, the webhook never fires. |
| 6a | Listing assets and claims | MINE | Not in code. | Prepare icon, screenshots, feature graphic. Do not claim anything the app does not do yet. Several "Soon" features are not built. |
| 6b | Track order: internal, closed, then production; pre-launch report read | MINE | Not in code. | Upload to internal testing first. Read the pre-launch report before promoting. |
| 6c | Staged rollout with halt condition and previous version ready | MINE | Not in code. | Start at 10%. Halt if crash rate rises or sign-in fails. Keep the previous build ready to promote. |
| 6d | Backend versioned, old fields kept, minimum-version check | FAIL | The sync API has no version field and no minimum-version gate (`website/app/api/sync/*`). | Add an `X-App-Version` header and a server gate that returns 426 for versions below a floor. Keep old sync fields until the floor is raised. |
| 6e | Crash reporting with mapping file uploaded | FAIL | No crash SDK in `package.json` or `src`. | Add a crash reporter (Sentry or Expo's own) and upload the R8 mapping file from each EAS build. |
| 6f | Retries and queues on bad network, idempotent writes | OPEN | Sync is a queue with retries (`src/sync/SyncProvider.tsx`). Payment verify is idempotent (see 5b). Not tested offline. | Test in the device run below. |
| 7a | Consent, purpose, retention written down | PARTIAL | `website/app/privacy/page.tsx` covers purpose and deletion. Retention says only "payment records are kept as the law requires". No period for other data. | Write a retention period for each data type. |
| 7b | Grievance contact published | FAIL (MINE) | The privacy page lists `finstreak1203@gmail.com` as the contact. No named grievance officer. | Name a grievance officer and a monitored address, and publish both on the policy page. |
| 7c | Children's data, parental consent if under-18 can use the app | MINE | The policy has a "Children" section. No age gate. | Decide the minimum age. If under 18 can sign up, add parental consent before upload. |

## 2. Blockers, in fix order

1. **Premium on Android must use Play Billing** (5a). Google rejects Razorpay for digital subscriptions. Decide before upload.
2. **Session tokens and the PIN record in plain storage** (3a, 3f). Move them to SecureStore.
3. **No crash reporting** (6e). You will not see crashes after launch without it.
4. **Package name** (1d, related). `app.json` says `com.finstreak.app`. A scratch prebuild generated `com.finstreak`, and the resolved Expo config says `com.finstreak.app`. The cause of the difference is not clear. The package name is permanent once uploaded. Confirm it in the Play Console before creating the app.
5. **Keystore and EAS credentials** (1a). Back them up and enrol in Play App Signing.
6. **Privacy paperwork** (2c, 2f, 7b, 7c). Data Safety answers, a named grievance officer, the content rating and the child-age decision.
7. **Backend version gate** (6d). Needed before any second release.
8. **Device run** (below) before promoting to production.

## 3. Secrets found

None in the source or in the exported Android JS bundle. Nothing needs rotating.

Two things look like secrets but are not:
- `mobile/.env.local` holds the Firebase web config and the API base URL. These are public identifiers that ship in every Firebase web app. The file is git-ignored.
- `src/premium/checkout.ts` names `checkout.razorpay.com`. That is a public URL.

The Razorpay key secret is held only on the server (`website/lib/server/razorpay.ts`). The app receives only the key id.

## 4. Data Safety draft

Verify each answer against the final build before you submit. The answers below assume the current code.

**Data collected**
- Personal info: name (from Google profile, if used), email address, user ID (Firebase uid), and friends' names when the user adds them to a split bill. Friends are third parties, so disclose them.
- Financial info: transactions, accounts, budgets, loans, investments, recurring bills, savings rules, goals, split bills (`website/lib/server/sync-tables.ts`), and payment references for premium.
- Messages: text the user types to FIN AI. The server sends it to Google's Gemini API.

**Data shared**
- Yes, with processors acting for FinStreak: Firebase / Google (sign-in, storage), Neon (database hosting), Razorpay (payments), Google Gemini (FIN AI). Play's "shared" definition has exceptions for service providers. Check the current wording before answering.

**Encryption in transit:** Yes. All traffic is HTTPS.

**Encryption at rest:** Server: yes, by the hosting providers. Device: the local store is not encrypted by the app. Device encryption applies, and the app does not add its own.

**Can users request deletion:** Yes. In the app (Settings > Delete account) and on the web (`/account-deletion`).

**Collected for:** App functionality. Account management. Payments. No advertising, no analytics SDK.

**Crash logs and performance:** Not collected yet. Change this answer when a crash reporter is added (6e).

## 5. What still needs a device run

Install the release build on a cheap device and the oldest Android version you support. The code cannot prove these, so they are OPEN until run:

- Sign up, sign out, sign in again, and kill the app at each step. Check that the session and the PIN survive, and that the app asks for the PIN again.
- Turn the network off during a transaction, then on again. Check that nothing is lost and nothing is written twice.
- Start a premium purchase, kill the app after paying, and reopen. Check that premium is granted.
- Open a `finstreak://` link from outside the app with the PIN set. Check that it does not open the screen behind the lock.
- Set the phone to another language and time zone. Check the dates and the rupee formatting. (The app asks for no runtime permission, so there is no permission to deny.)

## 6. Commands

```powershell
cd C:\Users\prudh\Desktop\Github\FinStreak\mobile
npx eas-cli login
npx eas-cli init
npx eas-cli credentials
npx eas-cli build --platform android --profile production
```

Run `credentials` before the first build to see what EAS holds. Back up the upload key it shows.
