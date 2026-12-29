import type { ParsedTransaction } from '@/import/types';
import type { Txn } from './activity';
import type { Account } from './accounts';
import { classifyMerchant } from './categoryClassifier';

/**
 * Dedup and account linking for imported rows. Ported from the Flutter app's
 * transaction_intake.dart. This is the canonical dedup rule for SMS, email and
 * statement imports.
 *
 * A row is a duplicate when any of these holds:
 *   1. its source id matches a stored row;
 *   2. its UPI ref matches a stored row with the same direction and amount;
 *   3. its content matches and it has neither a source id nor a UPI ref. This
 *      fallback is for id-less card alerts only. It never applies to a row with
 *      its own id, so genuine look-alike statement rows both survive.
 */

/** A bank account the import would create, because no stored account matches. */
export interface NewAccountPlan {
  bankName: string;
  accountNumber: string;
  accountType: 'bank' | 'credit_card';
}

export interface IntakePlan {
  fresh: ParsedTransaction[];
  duplicates: ParsedTransaction[];
  newAccounts: NewAccountPlan[];
}

/** The fields of a stored row that dedup and linking read. */
type StoredRowLike = Pick<Txn, 'type' | 'amountPaise' | 'occurredOn' | 'payee' | 'sourceEmailId' | 'upiRef' | 'cardNumber'>;

function refKey(ref: string, type: string, amount: number): string {
  return `${ref}|${type}|${amount.toFixed(2)}`;
}

function contentKey(type: string, amount: number, date: Date, merchant: string | null | undefined, acct: string | null | undefined): string {
  const m = (merchant ?? '').toLowerCase().trim();
  const a = (acct ?? '').toLowerCase().trim();
  // Dates compare by local day, unpadded, as the Flutter key does.
  const day = `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
  return `${type}|${amount.toFixed(2)}|${day}|${m}|${a}`;
}

/** The dedup index over the stored rows. `record` folds an accepted row in, so in-batch repeats collapse. */
export class Dedup {
  private readonly ids = new Set<string>();
  private readonly refs = new Set<string>();
  private readonly content = new Set<string>();

  static fromRows(rows: readonly StoredRowLike[]): Dedup {
    const d = new Dedup();
    for (const r of rows) {
      const amount = r.amountPaise / 100;
      if (r.sourceEmailId) d.ids.add(r.sourceEmailId);
      if (r.upiRef) d.refs.add(refKey(r.upiRef, r.type, amount));
      d.content.add(contentKey(r.type, amount, r.occurredOn, r.payee, r.cardNumber));
    }
    return d;
  }

  isDuplicate(t: ParsedTransaction): boolean {
    const hasId = t.emailId !== '';
    const hasRef = !!t.upiRef;
    if (hasId && this.ids.has(t.emailId)) return true;
    if (hasRef && this.refs.has(refKey(t.upiRef!, t.type, t.amount))) return true;
    if (!hasId && !hasRef) {
      if (this.content.has(contentKey(t.type, t.amount, t.date, t.merchant, t.accountNumber))) return true;
    }
    return false;
  }

  record(t: ParsedTransaction): void {
    if (t.emailId !== '') this.ids.add(t.emailId);
    if (t.upiRef) this.refs.add(refKey(t.upiRef, t.type, t.amount));
    this.content.add(contentKey(t.type, t.amount, t.date, t.merchant, t.accountNumber));
  }
}

const VAGUE = new Set(['bank', 'of', 'the', 'account', 'savings', 'current', 'card', 'credit', 'debit']);

/** True when two bank names share a telling word, such as "HDFC" in "HDFC Bank" and "My HDFC savings". */
function shareBankWord(a: string, b: string): boolean {
  const words = new Set(a.split(/[^a-z0-9]+/).filter((w) => w.length > 1 && !VAGUE.has(w)));
  return b.split(/[^a-z0-9]+/).some((w) => words.has(w));
}

/**
 * Finds the stored account for a bank and account number. The bank matches when it
 * equals the account's bank, or when the account's bank name contains it. An account
 * typed in by hand has no bank, so its name only has to mention the bank.
 */
export function findAccount(accounts: readonly Account[], bankName: string, accountNumber: string | null | undefined): Account | null {
  if (!accountNumber) return null;
  const bank = bankName.trim().toLowerCase();
  const num = accountNumber.trim().toLowerCase();
  for (const a of accounts) {
    const aBank = (a.bankName ?? a.name).trim().toLowerCase();
    const aNum = (a.accountNumber ?? '').trim().toLowerCase();
    if (aNum === num && (aBank === bank || aBank.includes(bank) || (!a.bankName && shareBankWord(aBank, bank)))) return a;
  }
  return null;
}

/** Classifies a batch against what is stored, without writing. Duplicates within the batch count as duplicates. */
export function planImport(incoming: readonly ParsedTransaction[], stored: readonly StoredRowLike[], accounts: readonly Account[]): IntakePlan {
  const dedup = Dedup.fromRows(stored);
  const fresh: ParsedTransaction[] = [];
  const duplicates: ParsedTransaction[] = [];
  const newAccounts: NewAccountPlan[] = [];
  const seen = new Set<string>();

  for (const t of incoming) {
    if (dedup.isDuplicate(t)) {
      duplicates.push(t);
      continue;
    }
    fresh.push(t);
    dedup.record(t);

    const number = t.accountNumber;
    if (number && findAccount(accounts, t.bankName, number) === null) {
      const key = `${t.bankName.toLowerCase()}|${number.toLowerCase()}`;
      if (!seen.has(key)) {
        seen.add(key);
        newAccounts.push({ bankName: t.bankName, accountNumber: number, accountType: t.accountType ?? 'bank' });
      }
    }
  }
  return { fresh, duplicates, newAccounts };
}

/** The memo for an imported row: the UPI ref, the VPA and the parser note. The card number has its own column. */
export function buildImportMemo(t: ParsedTransaction, source: string): string {
  const parts: string[] = [];
  if (t.upiRef) parts.push(`Ref: ${t.upiRef}`);
  if (t.upiVpa) parts.push(t.upiVpa);
  if (t.memo) parts.push(t.memo);
  const label = source === 'sms' ? 'SMS' : source === 'email' ? 'email' : 'statement';
  return parts.length === 0 ? `Imported from ${label}` : parts.join(' · ');
}

/**
 * The ledger row for an imported transaction, linked to [accountId] (or none).
 * The merchant classifier wins over the parser's own category, as in the APK.
 */
export function importDraft(t: ParsedTransaction, source: string, accountId: string | null): Omit<Txn, 'id'> {
  const matched = classifyMerchant(t.merchant, t.type);
  const fallback = t.category && t.category !== '' ? t.category : 'Other';
  return {
    type: t.type,
    amountPaise: Math.round(t.amount * 100),
    category: matched ? matched.name : fallback,
    payee: t.merchant ?? '',
    accountId,
    tagId: null,
    occurredOn: t.date,
    memo: buildImportMemo(t, source),
    transferRef: null,
    sourceEmailId: t.emailId || null,
    upiRef: t.upiRef ?? null,
    instrumentType: t.instrumentType ?? null,
    cardNumber: t.accountNumber ?? null,
    source,
    isRecurring: t.isRecurring ?? false,
  };
}
