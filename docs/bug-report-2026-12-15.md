# FinStreak bug report, 15 Dec 2026

Scope: the Expo app (`mobile/`), the website and sync API (`website/`), and the VPS deploy files (`deploy/`). Method: code review of the sync, AI, PIN and erase paths, plus browser checks on the local app. Each finding was checked against the question "can a real user hit this with no unusual steps, and does it cause real harm?"

## Confirmed bugs

### 1. "Erase all data" does not erase (High, confirmed in the browser)
- **Where:** `mobile/src/app/settings.tsx` calls `resetLedger()`, which remounts the providers in `mobile/src/app/_layout.tsx`. The sync store is reopened for the same user, so the same local data loads again.
- **Reproduced:** added an expense, chose Erase data and Erase everything. The Overview still showed the expense. The local store still held the row.
- **Also:** nothing is deleted on the server, so the next sync would pull the data back.
- **Fix in progress:** mark every live row deleted (soft delete), sync the deletions, then reset the screens. The server whitelist now accepts `deleted_at` for `savings_sweeps`. Not yet wired into the app.

### 2. FIN AI quota can be bypassed with guest accounts (Medium to High, cost)
- **Where:** `website/app/api/ai/generate/route.ts` limits calls per Firebase uid, 300 a day by default. Guest (anonymous) sign-in is enabled and needs no email.
- **Impact:** anyone can create new guest accounts and make unlimited paid Gemini calls with the operator's key.
- **Fix planned:** refuse anonymous tokens on the AI route, and add a per-IP limit at the edge.

### 3. PIN lock has no lockout (Medium, on-device)
- **Where:** `mobile/src/auth/PinLock.tsx`. Wrong PINs can be tried without limit. There are only 10,000 four-digit PINs.
- **Impact:** someone with the unlocked device can try every PIN in a few minutes.
- **Fix planned:** back off after five failed tries, starting at 30 seconds and doubling, with the wait shown on the lock screen.

### 4. Sync API accepts unbounded arrays and bodies (Low, denial of service)
- **Where:** `website/lib/server/sync-core.ts` allows any array length. `website/app/api/sync/push/route.ts` reads the whole body with no size limit.
- **Impact:** one signed-in account can store very large rows and slow the database for itself. Limited to its own data.
- **Fix planned:** cap array length and request size.

### 5. Savings sweeps could not be deleted on the server (Low, data)
- **Where:** `savings_sweeps` had no `deleted_at` column, so erased sweeps could never be marked deleted.
- **Fixed:** added nullable `deleted_at` to `savings_sweeps` in Neon, and to the whitelist. `db/schema.sql` still needs the same column.

## Hardening (not exploitable on their own)
- The web build keeps synced financial data unencrypted in `localStorage`. Any future XSS would expose it. Consider encrypting it with a key from the PIN.
- Signing out does not clear local data on a shared computer. The data is only readable after signing in again as the same user, but it stays in browser storage.
- The Caddy config in `deploy/Caddyfile` sends no HSTS, `nosniff` or referrer-policy headers. Add them before launch.

## Checked and not a bug
- **Sync IDOR:** pulls are filtered by the verified token's uid, and upserts only update rows owned by the same user.
- **SQL injection:** all queries are parameterised, and table and column names come from a whitelist.
- **CORS:** the sync API uses bearer tokens, not cookies, so a wildcard origin does not enable CSRF.
- **Firebase rewrite:** the `/__/auth` proxy target is fixed in config, not taken from the request.

## Status
- Done: the erase root cause is found and reproduced, `savings_sweeps.deleted_at` is in Neon, and the whitelist is updated.
- Not done: the erase fix itself, the AI anonymous-account block, the PIN lockout, the sync size limits, the Caddy headers, and the tests for these changes.
