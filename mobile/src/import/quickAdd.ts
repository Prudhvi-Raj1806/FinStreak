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
  /** The user's account at the bank the message names, or null when there is none. */
  accountId: string | null;
  /** The bank the message names when the user has no account there yet, so one can be added. */
  newBank: { name: string; accountNumber: string | null } | null;
}

/**
 * Bank keywords found in free text, and the bank's full name. As in the APK, the
 * order matters: a short code never hides a longer phrase.
 */
const BANK_NAMES: [string, string][] = [
  ['state bank', 'State Bank of India'], ['sbi', 'State Bank of India'],
  ['hdfc', 'HDFC Bank'], ['icici', 'ICICI Bank'], ['axis', 'Axis Bank'], ['kotak', 'Kotak Mahindra Bank'],
  ['yes bank', 'YES Bank'], ['idbi', 'IDBI Bank'], ['canara', 'Canara Bank'],
  ['punjab national', 'Punjab National Bank'], ['pnb', 'Punjab National Bank'],
  ['bank of baroda', 'Bank of Baroda'], ['union bank', 'Union Bank of India'], ['indusind', 'IndusInd Bank'],
  ['idfc', 'IDFC First Bank'], ['federal', 'Federal Bank'], ['rbl', 'RBL Bank'], ['bank of india', 'Bank of India'],
  ['indian bank', 'Indian Bank'], ['central bank', 'Central Bank of India'],
  ['indian overseas', 'Indian Overseas Bank'], ['hsbc', 'HSBC'],
];

/** The bank a message names, and the user's account there when they have one. */
export function bankInText(text: string, accounts: readonly Account[]): { name: string; accountId: string | null } | null {
  const lower = text.toLowerCase();
  const hit = BANK_NAMES.find(([keyword]) => lower.includes(keyword));
  if (!hit) return null;
  const [keyword, name] = hit;
  const match = accounts.find((a) => {
    const hay = `${a.name} ${a.bankName ?? ''}`.toLowerCase();
    return hay.includes(name.toLowerCase()) || hay.includes(keyword);
  });
  return { name, accountId: match ? match.id : null };
}

/** Reads a pasted message into a draft, or null when it holds no transaction. */
export function quickAddFromText(text: string, accounts: readonly Account[], now: Date = new Date()): QuickAddDraft | null {
  const trimmed = text.trim();
  if (trimmed === '') return null;
  // Free text has no sender, so the parser reads the body alone.
  const parsed = parseSms({ body: trimmed, sender: '', smsId: '', date: now });
  if (!parsed || parsed.amount <= 0) return null;

  const bank = bankInText(trimmed, accounts);
  const matched = classifyMerchant(parsed.merchant, parsed.type);
  return {
    amount: parsed.amount,
    type: parsed.type,
    merchant: parsed.merchant,
    date: parsed.date,
    // A person-to-person transfer has no merchant category. Fall back to Other, or Income Other.
    category: matched ? matched.name : 'Other',
    accountId: bank?.accountId ?? null,
    newBank: bank && !bank.accountId ? { name: bank.name, accountNumber: parsed.accountNumber || null } : null,
  };
}
