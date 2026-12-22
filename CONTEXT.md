# FinStreak — Domain & Architecture Context

Names for the seams that matter, so future work (and architecture reviews) reuse
them instead of re-deriving them. The Flutter app was removed; it is in git history.

## Domain language

### ParsedTransaction
The pivot type of the whole import stack: a single transaction as read from a
bank message, before it is persisted — type, amount, date, merchant, account
number, UPI ref/VPA, source id, instrument, currency. Produced by the parsers
(SMS, email, statement), consumed by **Transaction Intake**. Currently declared
inside `core/services/email_parser_service.dart`; its natural home is
`core/models/` (a shared seam should not live inside one adapter). See the
"Bank Parser" opportunity for the parser side.

### Transaction Intake
The deep module that turns one or more `ParsedTransaction`s into saved rows. It
owns the rules that used to be copy-pasted into each import screen: dedup,
account detection, categorisation, memo building, mandate routing, persistence.

Interface (a two-phase seam, because the screens preview and let the user
deselect before committing):

- `prepare(List<ParsedTransaction>) -> IntakePlan { fresh, duplicates, newAccounts }`
  — loads dedup state **once**, classifies, detects new accounts. Writes nothing.
- `commit(selectedRows, confirmedAccounts, source) -> IntakeResult { saved, skipped, accountsCreated }`
  — creates confirmed accounts, persists rows, with in-batch dedup. `source` is
  the channel tag (`sms` | `email` | `statement`).
- `ingestOne(ParsedTransaction, source)` — one-shot path for the realtime SMS
  listener and background drain (no preview).

Lives in `core/services/` (an upgrade of the former `TransactionImporter`).
Depends on narrow port interfaces (`TxnStore`, `AccountStore`, `RecurringStore`)
that the Firestore DAOs implement — those ports are the test surface.

**Canonical dedup rule** (unifies the three screens' divergent rules):
a `ParsedTransaction` is a duplicate when any of —
1. its source id (email/SMS id) matches a still-existing stored row;
2. its UPI ref matches, where the ref is qualified by direction + amount (so a
   charge and its refund that share one ref stay distinct);
3. its content signature matches **and the row carries no source id and no UPI
   ref** (the id-less SMS card-alert fallback — never applied to statement rows,
   which must keep distinct ids so legitimate look-alike payments both survive).
A UPI Mandate Setup is deduped by UMN and routed to the recurring list, never
the ledger. In-batch dedup keys on source id first, then ref, then (id-less
only) content.

### Import sources
Three channels feed Transaction Intake: **SMS** (live listener + on-demand
screen), **email** (Gmail), and **statement** (PDF). Each has its own preview
screen; all three share one intake seam.
