import { classifyMerchant } from '@/domain/categoryClassifier';
import type { Account } from '@/domain/accounts';
import { parseSms } from './parsers/sms';

/**
 * "Quick add from text" on New Transaction: a pasted bank message fills the form.
 * Ported from the APK's _autoFillFromText. The user reviews the result and saves.
 */

export interface QuickAddDraft {
  amount: number;
  type: 'expense' | 'income';
  merchant: string | null;
  date: Date;
  category: string;
  /** The account the message names, or null when none is recognised. */
  accountId: string | null;
}

/** Bank keywords found in free text, mapped to the bank name an account is stored under. */
const BANK_KEYWORDS: [string, string][] = [
  ['state bank', 'state bank'], ['sbi', 'state bank'], ['hdfc', 'hdfc'], ['icici', 'icici'],
  ['axis', 'axis'], ['kotak', 'kotak'], ['idfc', 'idfc'], ['indusind', 'indusind'],
  ['yes bank', 'yes bank'], ['canara', 'canara'], ['bank of baroda', 'baroda'],
  ['union bank', 'union bank'], ['punjab national', 'punjab national'], ['bank of india', 'bank of india'],
  ['indian overseas', 'indian overseas'], ['hsbc', 'hsbc'],
];

/** The account whose bank (or name) carries the bank the text names. */
export function accountForText(text: string, accounts: readonly Account[]): string | null {
  const lower = text.toLowerCase();
  const hit = BANK_KEYWORDS.find(([kw]) => lower.includes(kw));
  if (!hit) return null;
  const bank = hit[1];
  const match = accounts.find((a) => (a.bankName ?? a.name).toLowerCase().includes(bank));
  return match ? match.id : null;
}

/** Reads a pasted message into a draft, or null when it holds no transaction. */
export function quickAddFromText(text: string, accounts: readonly Account[], now: Date = new Date()): QuickAddDraft | null {
  const trimmed = text.trim();
  if (trimmed === '') return null;
  // Free text has no sender, so the parser reads the body alone.
  const parsed = parseSms({ body: trimmed, sender: '', smsId: '', date: now });
  if (!parsed || parsed.amount <= 0) return null;

  const matched = classifyMerchant(parsed.merchant, parsed.type);
  return {
    amount: parsed.amount,
    type: parsed.type,
    merchant: parsed.merchant,
    date: parsed.date,
    // A person-to-person transfer has no merchant category. Fall back to Other, or Income Other.
    category: matched ? matched.name : 'Other',
    accountId: accountForText(trimmed, accounts),
  };
}
