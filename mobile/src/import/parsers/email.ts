import { cleanName, toNum, type ParsedTransaction } from '../types';

/**
 * Bank alert email parser. Ported from email_parser_service.dart. Each bank
 * format has its own handler, checked in order; the universal parser handles
 * the common "A/c debited/credited" layout for any other bank. The first
 * handler that returns a transaction wins.
 */

interface Classification {
  category: string;
  instrument: string;
  type: 'expense' | 'income';
  recurring: boolean;
}

export interface EmailInput {
  body: string;
  emailId: string;
  /** When the message was received. Used when the body has no date of its own. */
  emailDate?: Date | null;
  /** The sender address, e.g. "alerts@hdfcbank.net". Used to name the bank. */
  senderEmail?: string | null;
}

// ── Helpers ─────────────────────────────────────────────

/** Strips tags and entities and collapses whitespace, so split table cells read as text. */
function preprocess(body: string): string {
  let t = body;
  if (t.includes('<') && t.includes('>')) {
    t = t
      .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, ' ')
      .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, ' ')
      .replace(/<!--[\s\S]*?-->/g, ' ')
      .replace(/<[^>]+>/g, ' ');
  }
  t = t
    .split('&nbsp;').join(' ')
    .split('&amp;').join('&')
    .split('&lt;').join('<')
    .split('&gt;').join('>')
    .split('&#39;').join("'")
    .split('&quot;').join('"')
    .split('&ldquo;').join('"')
    .split('&rdquo;').join('"');
  return t.replace(/\s+/g, ' ').trim();
}

/** The first capture group, or null. */
function group(re: RegExp, body: string): string | null {
  const m = re.exec(body);
  return m && m.length >= 2 && m[1] !== undefined ? m[1] : null;
}

function double(re: RegExp, body: string): number | null {
  const raw = group(re, body);
  return raw === null ? null : toNum(raw);
}

function cleanMerchant(raw: string | null): string | null {
  if (raw === null) return null;
  const cleaned = raw.replace(/\s+/g, ' ').trim();
  return cleaned === '' ? null : cleaned;
}

/** For a UPI "Info" string like "UPI-987838759482-GARBHANA", returns the trailing payee name. */
function cleanInfo(raw: string | null): string | null {
  if (raw === null) return null;
  let s = raw.replace(/\s+/g, ' ').trim();
  if (s === '') return null;
  const parts = s.split('-');
  if (parts.length >= 2 && parts[0].toUpperCase().includes('UPI')) {
    const tail = parts[parts.length - 1].trim();
    if (tail !== '') s = tail;
  }
  return s === '' ? null : s;
}

const MONTHS: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12,
};

/** Parses the common Indian-bank date formats. Returns null on failure. */
export function parseEmailDate(raw: string | null): Date | null {
  if (raw === null) return null;
  const s = raw.trim();
  const mon = (name: string) => MONTHS[name.toLowerCase().slice(0, 3)];

  let p: string[];
  let m: number | undefined;
  if (/^\d{1,2}-[A-Za-z]{3}-\d{4}$/.test(s)) {
    p = s.split('-');
    m = mon(p[1]);
    return m === undefined ? null : new Date(Number(p[2]), m - 1, Number(p[0]));
  }
  if (/^\d{1,2}-[A-Za-z]{3}-\d{2}$/.test(s)) {
    p = s.split('-');
    m = mon(p[1]);
    return m === undefined ? null : new Date(2000 + Number(p[2]), m - 1, Number(p[0]));
  }
  if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(s)) {
    p = s.split('/');
    return new Date(Number(p[2]), Number(p[1]) - 1, Number(p[0]));
  }
  if (/^\d{1,2}\/\d{1,2}\/\d{2}$/.test(s)) {
    p = s.split('/');
    return new Date(2000 + Number(p[2]), Number(p[1]) - 1, Number(p[0]));
  }
  if (/^\d{1,2}-\d{1,2}-\d{4}$/.test(s)) {
    p = s.split('-');
    return new Date(Number(p[2]), Number(p[1]) - 1, Number(p[0]));
  }
  if (/^\d{1,2}-\d{1,2}-\d{2}$/.test(s)) {
    p = s.split('-');
    return new Date(2000 + Number(p[2]), Number(p[1]) - 1, Number(p[0]));
  }
  const mdy = /^([A-Za-z]{3,9})\s+(\d{1,2}),?\s+(\d{4})$/.exec(s);
  if (mdy) {
    m = mon(mdy[1]);
    return m === undefined ? null : new Date(Number(mdy[3]), m - 1, Number(mdy[2]));
  }
  const dmy = /^(\d{1,2})\s+([A-Za-z]{3,9}),?\s+(\d{4})$/.exec(s);
  if (dmy) {
    m = mon(dmy[2]);
    return m === undefined ? null : new Date(Number(dmy[3]), m - 1, Number(dmy[1]));
  }
  return null;
}

/** The date of a card alert, with its time when one is given. */
function withTime(date: Date, time: string | null): Date {
  if (time === null) return date;
  const tp = time.split(':');
  if (tp.length !== 3) return date;
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), Number(tp[0]) || 0, Number(tp[1]) || 0, Number(tp[2]) || 0);
}

// ── Bank detection ───────────────────────────────────────

interface BankKeys {
  name: string;
  keywords: string[];
}

const BANK_KEYWORDS: BankKeys[] = [
  { name: 'HDFC', keywords: ['hdfc'] },
  { name: 'ICICI', keywords: ['icici'] },
  { name: 'SBI', keywords: ['sbi', 'state bank'] },
  { name: 'AXIS', keywords: ['axis'] },
];

function detectBank(body: string): BankKeys | null {
  const lower = body.toLowerCase();
  for (const bank of BANK_KEYWORDS) {
    if (bank.keywords.some((kw) => lower.includes(kw))) return bank;
  }
  return null;
}

const BANK_MASTER: Record<string, string> = {
  hdfcbank: 'HDFC', hdfc: 'HDFC', icicibank: 'ICICI', icici: 'ICICI',
  sbicard: 'SBI', sbi: 'SBI', axisbank: 'Axis', axis: 'Axis',
  kotak: 'Kotak', yes: 'Yes Bank', idbi: 'IDBI', canarabank: 'Canara',
  canara: 'Canara', pnb: 'PNB', bankofbaroda: 'Bank of Baroda',
  bankofindia: 'Bank of India', bankofmaharashtra: 'Bank of Maharashtra',
  centralbank: 'Central Bank', indianbank: 'Indian Bank', iob: 'IOB',
  punjabandsind: 'Punjab & Sind', uco: 'UCO',
  unionbankonline: 'Union Bank', bandhan: 'Bandhan', csb: 'CSB',
  cityunionbank: 'City Union', dcb: 'DCB', dhan: 'Dhanlaxmi',
  federal: 'Federal', indusind: 'IndusInd', idfcfirst: 'IDFC First',
  jkb: 'J&K Bank', karnatakabank: 'Karnataka', kvb: 'KVB',
  nainitalbank: 'Nainital', rbl: 'RBL', southindianbank: 'South Indian',
  tmb: 'TMB', au: 'AU Bank', equitas: 'Equitas', ujjivansfb: 'Ujjivan',
  slice: 'Slice', jana: 'Jana', ippbonline: 'India Post', fino: 'Fino',
  airtelpayments: 'Airtel Payments', nsdlpayments: 'NSDL Payments',
  dbs: 'DBS', sc: 'StanChart', hsbc: 'HSBC',
  americanexpress: 'Amex', citigroup: 'Citi',
};

function prettyPrefix(p: string): string {
  return p === '' ? 'Bank' : p.charAt(0).toUpperCase() + p.slice(1);
}

/** The bank named by the sender address, or null when it cannot be told. */
export function bankFromSender(sender: string | null | undefined): string | null {
  if (!sender) return null;
  const s = sender.toLowerCase();
  const at = s.indexOf('@');
  const domain = at >= 0 ? s.slice(at + 1) : s;

  const m = /([a-z0-9]+)\.bank\.in/.exec(domain);
  if (m) {
    const prefix = m[1];
    return BANK_MASTER[prefix] ?? prettyPrefix(prefix);
  }
  for (const [key, bank] of Object.entries(BANK_MASTER)) {
    if (domain.includes(key)) return bank;
  }
  return null;
}

// ── Skip rules ───────────────────────────────────────────

/** Phrases for a future or due debit, not a completed transaction. */
const UPCOMING_DEBIT = [
  'will be debited',
  'will be deducted',
  'is due on',
  'payment is due',
  'due for payment',
  'is scheduled',
  'to cancel this debit',
  'cancel this standing instruction',
  'upcoming autopay',
  'to be debited by',
  'upcoming transaction',
];

/** Advisory, policy or marketing notices that mention an amount but move no money. */
const ADVISORY = [
  'will soon be applicable',
  'transfer limit',
  'limits on new beneficiar',
  'newly added beneficiar',
  'capped at',
  'terms and conditions apply',
  'to protect your account',
  'scheduled maintenance',
  'system maintenance',
  'services will be unavailable',
  'services unavailable',
  'will be unavailable',
  'will be intermittently unavailable',
  'undergoing a scheduled',
];

/** Marketing phrases. Matched against the lowercased body. */
const PROMO_MARKERS = [
  'cashback of up to',
  'cashback up to',
  'get a cashback',
  'up to inr',
  'up to rs',
  'upto inr',
  'upto rs',
  'earn up to',
  'earn upto',
  'apply now',
  'limited period',
  'exclusive offer',
  'avail this offer',
  'offer ends',
  'reward points',
  'voucher',
  'congratulations',
  'as low as',
  'coverage against',
  'insurance coverage',
  'life insurance',
  'peace of mind',
];

const OFFER_AMOUNT = /up\s*to\s*(?:inr|rs\.?|₹)?\s*[\d,]+/i;

function isUpcomingDebit(lower: string): boolean {
  return UPCOMING_DEBIT.some((p) => lower.includes(p));
}

function isAdvisory(lower: string): boolean {
  return ADVISORY.some((p) => lower.includes(p));
}

function isPromotional(lower: string): boolean {
  return OFFER_AMOUNT.test(lower) || PROMO_MARKERS.some((p) => lower.includes(p));
}

// ── Universal classifier and patterns ────────────────────

/** Ordered: recurring (AutoPay, EMI) first. The first match wins. */
function classify(body: string): Classification {
  const b = body.toLowerCase();
  const has = (s: string) => b.includes(s);
  const hasWord = (w: string) => new RegExp(`\\b${w}\\b`).test(b);

  if (has('autopay') || has('mandate')) {
    return { category: 'UPI AutoPay Mandate Debit', instrument: 'upi', type: 'expense', recurring: true };
  }
  if (hasWord('emi') && (has('debited') || has('debit'))) {
    return { category: 'Loan EMI Debit', instrument: 'loan', type: 'expense', recurring: true };
  }
  if (has('withdrawn') || hasWord('atm')) {
    return { category: 'ATM Withdrawal', instrument: 'atm', type: 'expense', recurring: false };
  }
  if (has('debit card') && (has('debited') || has('spent'))) {
    return { category: 'Debit Card POS Purchase', instrument: 'card', type: 'expense', recurring: false };
  }
  if (has('credit card') && (has('spent') || has('used for a transaction') || has('has been spent'))) {
    return { category: 'Credit Card Purchase', instrument: 'card', type: 'expense', recurring: false };
  }
  if (has('upi') && has('debited')) return { category: 'UPI Debit', instrument: 'upi', type: 'expense', recurring: false };
  if (has('upi') && has('credited')) return { category: 'UPI Credit', instrument: 'upi', type: 'income', recurring: false };
  if (has('imps') && has('debited')) return { category: 'IMPS Debit', instrument: 'imps', type: 'expense', recurring: false };
  if (has('imps') && has('credited')) return { category: 'IMPS Credit', instrument: 'imps', type: 'income', recurring: false };
  if (has('credited') && (has('salary') || has('neft') || has('rtgs') || has('deposit'))) {
    return { category: 'Account Credit', instrument: 'neft', type: 'income', recurring: false };
  }
  if (has('refund') || has('reversal') || has('credited back')) {
    return { category: 'Refund / Reversal', instrument: 'refund', type: 'income', recurring: false };
  }
  if ((has('charges') || has('fee') || has('gst')) && has('debited')) {
    return { category: 'Bank Charges', instrument: 'charge', type: 'expense', recurring: false };
  }
  if (has('interest') && has('credited')) {
    return { category: 'Interest Credit', instrument: 'interest', type: 'income', recurring: false };
  }
  if (has('debited') || has('spent') || has('withdrawn')) {
    return { category: 'Debit', instrument: 'other', type: 'expense', recurring: false };
  }
  if (has('credited') || has('received') || has('deposited')) {
    return { category: 'Credit', instrument: 'other', type: 'income', recurring: false };
  }
  return { category: 'Transaction', instrument: 'other', type: 'expense', recurring: false };
}

const U_AMOUNT = /(?:INR|Rs\.?)\s*([\d,]+(?:\.\d{1,2})?)/i;
const U_ACCOUNT = /(?:A\/c|account)\s*(?:no\.?|number)?\s*:?\s*(?:XX|ending(?:\s+in)?)?\s*[xX*]*(\d{3,4})/i;
const U_REF = /(?:UPI Ref|IMPS Ref|Mandate Ref|Ref(?:\.|erence)?(?:\s*(?:no|id))?|Txn)[:\s.]+([0-9]{4,})/i;
const U_MERCHANT = /(?:at|to|towards|merchant[:\s]+)\s*([A-Z][A-Za-z0-9\s@./_-]+?)(?:\s+on|\s+Ref|\.)/i;
const U_UPI_PARTY = /UPI\/(?:P2M|P2A|P2P)\/[A-Za-z0-9]+\/([A-Za-z][A-Za-z0-9 .&_-]+?)\s*(?:[/\n<]|$)/i;
const U_UPI_REF = /UPI\/(?:P2M|P2A|P2P)\/(\d+)/i;
const HDFC_UPI_REF = /UPI\s+transaction\s+reference\s+(?:no|number)\.?:?\s*(\d+)/i;
const BALANCE = /(?:available balance|avl\.? bal|avbl bal|balance)[^\d]*(?:INR|Rs\.?)?\s*([\d,]+\.?\d*)/i;
const MERCHANT_LABEL = /merchant\s*name\s*:?\s*([A-Za-z0-9][A-Za-z0-9 ._&/-]*?)\s*(?:axis|hdfc|icici|sbi|kotak|card|a\/c|account|date|available|total|no\b|xx)/i;
const INFO_LABEL = /info\s*:?\s*([A-Za-z0-9 ._/&-]+)/i;
const GENERIC_DATE = new RegExp(
  [
    String.raw`\d{1,2}-[A-Za-z]{3}-\d{4}`,
    String.raw`\d{1,2}-[A-Za-z]{3}-\d{2}`,
    String.raw`[A-Za-z]{3,9}\s+\d{1,2},?\s+\d{4}`,
    String.raw`\d{1,2}\s+[A-Za-z]{3,9},?\s+\d{4}`,
    String.raw`\d{1,2}\/\d{1,2}\/\d{4}`,
    String.raw`\d{1,2}-\d{1,2}-\d{4}`,
    String.raw`\d{1,2}\/\d{1,2}\/\d{2}`,
    String.raw`\d{1,2}-\d{1,2}-\d{2}`,
  ].join('|'),
  'i',
);

// ── Bank-specific handlers ───────────────────────────────

/** ICICI credit card, "has been used for a transaction". Always a debit. */
function parseIciciCreditCard(body: string, emailId: string): ParsedTransaction | null {
  const amount = double(/INR\s*([\d,]+\.?\d*)/i, body);
  if (amount === null) return null;
  const cardDigits = group(/Credit Card\s+XX(\d{4})/i, body);
  const cardNumber = cardDigits !== null ? `XX${cardDigits}` : null;

  let payee = group(/Info:\s*UPI-\d+-([A-Za-z][A-Za-z ]*?)\s*(?:\.|$)/i, body);
  payee ??= group(/Info:\s*(.+?)(?:\.|$)/, body);
  payee = cleanMerchant(payee);

  const dateStr = group(/on\s+(\w+\s+\d{2},\s+\d{4})/i, body);
  const upiRef = group(/UPI-(\d+)-/, body);

  return {
    amount,
    type: 'expense',
    merchant: payee ?? null,
    date: parseEmailDate(dateStr) ?? new Date(),
    accountNumber: cardNumber,
    availableBalance: null,
    bankName: 'ICICI',
    emailId,
    memo: upiRef !== null ? `UPI: ${upiRef}` : null,
    accountType: 'credit_card',
    upiRef,
    category: 'Credit Card Purchase',
    instrumentType: 'card',
  };
}

/** ICICI credit card bill payment received. The credit side of paying the bill, so income. */
function parseIciciCardPayment(body: string, emailId: string): ParsedTransaction | null {
  const amount = double(/payment of\s+(?:INR|Rs\.?|₹)?\s*([\d,]+(?:\.\d{1,2})?)/i, body);
  if (amount === null) return null;
  const cardDigits = group(/(\d{4})\s+on\b/i, body);
  const dateStr = group(/on\s+(\d{1,2}-[A-Za-z]{3}-\d{4})/i, body);
  return {
    amount,
    type: 'income',
    merchant: 'ICICI Credit Card Payment',
    date: parseEmailDate(dateStr) ?? new Date(),
    accountNumber: cardDigits !== null ? `XX${cardDigits}` : null,
    availableBalance: null,
    bankName: 'ICICI',
    emailId,
    accountType: 'credit_card',
    category: 'Card Bill Payment',
    instrumentType: 'card',
  };
}

/** ICICI "You have made an online …" transfer or payment. Money out, so an expense. */
function parseIciciTransfer(body: string, emailId: string): ParsedTransaction | null {
  const amount = double(/of\s+(?:INR|Rs\.?|₹)?\s*([\d,]+(?:\.\d{1,2})?)\s+towards/i, body);
  if (amount === null) return null;

  const payee = cleanMerchant(group(/towards\s+([A-Za-z0-9][A-Za-z0-9 ./&'-]+?)\s+(?:on|from)\b/i, body));
  const acct = group(/(?:Savings|Current)\s+Account\s+[Xx*]*(\d{3,4})/i, body);
  const dateStr = group(/on\s+([A-Za-z]{3}\s+\d{1,2},\s+\d{4})/i, body);
  const ref = group(/Transaction ID is\s+(\d+)/i, body);

  const lower = body.toLowerCase();
  const instrument = lower.includes('imps') ? 'imps' : lower.includes('neft') ? 'neft' : lower.includes('rtgs') ? 'rtgs' : 'transfer';
  const toCard = /to\b[^.]*(?:\bCCA\b|Credit Card)/i.test(body);

  return {
    amount,
    type: 'expense',
    merchant: payee ?? null,
    date: parseEmailDate(dateStr) ?? new Date(),
    accountNumber: acct !== null ? `XX${acct}` : null,
    availableBalance: null,
    bankName: 'ICICI',
    emailId,
    memo: ref !== null ? `Txn ID: ${ref}` : null,
    upiRef: ref,
    category: toCard ? 'Card Bill Payment' : 'Transfer',
    instrumentType: instrument,
  };
}

/** Kotak811 UPI payment or receipt, in either the prose or the labelled layout. */
function parseKotakUpi(body: string, emailId: string, emailDate: Date | null): ParsedTransaction | null {
  const lower = body.toLowerCase();
  const amount = double(/(?:INR|Rs\.?|₹)\s*([\d,]+(?:\.\d{1,2})?)/i, body);
  if (amount === null) return null;

  // "received … credit" is income. A payment made is an expense.
  const isCredit = lower.includes('received') && !lower.includes('made a');

  let merchant: string | null = null;
  const patterns = [
    String.raw`Sender\s*:?\s*([A-Za-z][A-Za-z .]+?)\s+(?:UPI|Date|Amount|RRN|Ref|$)`,
    String.raw`(?:Receiver|Beneficiary|Payee)\s*:?\s*([A-Za-z][A-Za-z .]+?)\s+(?:UPI|Date|Amount|RRN|Ref|$)`,
    String.raw`towards\s+([A-Za-z0-9][A-Za-z0-9 .&'/-]+?)\s*(?:through|on|\.|,|$)`,
    String.raw`from\s+([A-Za-z0-9][A-Za-z0-9 .&'/-]+?)\s*(?:through|on|\.|,|$)`,
  ];
  for (const p of patterns) {
    merchant = cleanMerchant(group(new RegExp(p, 'i'), body));
    if (merchant) break;
  }

  const vpa = group(/UPI\s*ID\s*:?\s*([a-z0-9._-]+@[a-z]{2,})/i, body);
  const ref = group(/UPI\s+Reference\s+(?:Number|No)\.?\s*(?:\(?\s*RRN\s*\)?)?\s*:?\s*(\d+)/i, body);
  const acctDigits = group(/A\/?c\s*\(?\s*[Xx*]*(\d{3,4})/i, body);
  const dateStr = group(/Date\s*:?\s*(\d{1,2}\/\d{1,2}\/\d{2,4})/i, body);

  return {
    amount,
    type: isCredit ? 'income' : 'expense',
    merchant: merchant ? merchant : null,
    date: parseEmailDate(dateStr) ?? emailDate ?? new Date(),
    accountNumber: acctDigits !== null ? `XX${acctDigits}` : null,
    availableBalance: null,
    bankName: 'Kotak',
    emailId,
    memo: ref !== null ? `Ref: ${ref}` : null,
    upiRef: ref,
    upiVpa: vpa,
    category: isCredit ? 'UPI Credit' : 'UPI Debit',
    instrumentType: 'upi',
  };
}

/** ICICI account credit or debit with an "Info:" note, such as quarterly interest. */
function parseIciciAccountAlert(body: string, emailId: string): ParsedTransaction | null {
  const lower = body.toLowerCase();
  const isCredit = lower.includes('has been credited');

  const amount = double(/(?:credited|debited)\s+with\s+(?:INR|Rs\.?|₹)\s*([\d,]+(?:\.\d{1,2})?)/i, body);
  if (amount === null) return null;

  const acctDigits = group(/account\s+[Xx*]*(\d{3,})/i, body);
  const dateStr = group(/on\s+(\d{1,2}-[A-Za-z]{3}-\d{2,4})/i, body);

  const isInterest = lower.includes('int.pd') || lower.includes('interest');
  let label: string | null = null;
  if (isInterest) {
    label = 'Interest';
  } else {
    const info = group(/Info:\s*(.+)/i, body);
    if (info !== null) {
      const rest = info.replace(/^[Xx*\d]+:?\s*/, '');
      label = /[A-Za-z][A-Za-z ]{1,}/.exec(rest)?.[0].trim() ?? null;
    }
  }

  return {
    amount,
    type: isCredit ? 'income' : 'expense',
    merchant: label ? label : null,
    date: parseEmailDate(dateStr) ?? new Date(),
    accountNumber: acctDigits !== null ? `XX${acctDigits}` : null,
    availableBalance: null,
    bankName: 'ICICI',
    emailId,
    category: isInterest ? 'Interest Credit' : isCredit ? 'Account Credit' : 'Account Debit',
    instrumentType: isInterest ? 'interest' : 'transfer',
  };
}

/** HDFC credit: "Rs.X has been successfully credited to your HDFC Bank account ending in 0229". */
function parseHdfcCredit(body: string, emailId: string, emailDate: Date | null): ParsedTransaction | null {
  let amount = double(/(?:Rs\.?\s*)?INR\s*([\d,]+(?:\.\d{1,2})?)\s+has been successfully/i, body);
  amount ??= double(/Rs\.?\s*([\d,]+(?:\.\d{1,2})?)\s+has been successfully/i, body);
  amount ??= double(/(?:Rs\.?\s*)?INR\s*([\d,]+(?:\.\d{1,2})?)/i, body);
  amount ??= double(/Rs\.?\s*([\d,]+(?:\.\d{1,2})?)/i, body);
  if (amount === null) return null;

  const acctDigits = group(/ending\s+(?:in\s+)?[Xx*]*(\d{3,4})/i, body);

  let sender = cleanMerchant(group(/Sender:\s*([A-Za-z][A-Za-z .]+?)\s*(?:\(|$)/i, body));
  sender ??= cleanMerchant(group(/(?:NEFT|IMPS|RTGS)\s*Cr-[^-]*-([A-Za-z][A-Za-z .]+?)-/i, body));

  const vpa = group(/([a-z0-9._-]+@[a-z]{2,})/i, body);

  let dateStr = group(/Date:\s*(\d{1,2}[-/]\d{1,2}[-/]\d{2,4})/i, body);
  dateStr ??= group(/on\s+(\d{1,2}-[A-Za-z]{3}-\d{4})/i, body);

  const ref = group(/(?:UPI\s*Reference\s*No\.?|Ref(?:erence)?\s*No\.?)\s*:?\s*(\d+)/i, body);
  const balance = double(/available balance[^0-9]*(?:Rs\.?\s*)?(?:INR\s*)?([\d,]+(?:\.\d{1,2})?)/i, body);

  const lower = body.toLowerCase();
  const instrument = lower.includes('neft')
    ? 'neft'
    : lower.includes('imps')
      ? 'imps'
      : lower.includes('rtgs')
        ? 'rtgs'
        : vpa !== null || lower.includes('upi')
          ? 'upi'
          : 'neft';
  const isUpi = instrument === 'upi';

  return {
    amount,
    type: 'income',
    merchant: sender ? sender : 'HDFC Bank Credit',
    date: parseEmailDate(dateStr) ?? emailDate ?? new Date(),
    accountNumber: acctDigits !== null ? `XX${acctDigits}` : null,
    availableBalance: balance,
    bankName: 'HDFC',
    emailId,
    memo: ref !== null ? `Ref: ${ref}` : null,
    upiRef: ref,
    upiVpa: vpa,
    category: isUpi ? 'UPI Credit' : 'Account Credit',
    instrumentType: instrument,
  };
}

/** HDFC UPI debit or fund transfer: "… debited from your account ending 0229 towards VPA …". */
function parseHdfc(body: string, emailId: string): ParsedTransaction | null {
  const lower = body.toLowerCase();
  const amount = double(/Rs\.(\d+(?:\.\d{1,2})?)/, body);
  if (amount === null) return null;

  const type: 'expense' | 'income' = lower.includes('is credited') ? 'income' : 'expense';
  const isCreditCard = lower.includes('credit card');

  const acctDigits = group(/(?:account|card)\s*\(?\s*ending\s*(?:in\s+)?(\d{4})/i, body);

  let payee = group(/(?:towards|to)\s+VPA\s+\S+\s*\(([^)]+)\)/i, body);
  payee ??= group(/(?:towards|to)\s+VPA\s+(\S+)/i, body);
  payee ??= group(/paid to\s+(\S+)/i, body);
  payee = cleanMerchant(payee);

  const dateStr = group(/on\s+(\d{2}-\d{2}-\d{2})\.?/, body) ?? group(GENERIC_DATE, body);
  const upiRef = group(HDFC_UPI_REF, body);

  return {
    amount,
    type,
    merchant: payee ? payee : null,
    date: parseEmailDate(dateStr) ?? new Date(),
    accountNumber: acctDigits !== null ? `XX${acctDigits}` : null,
    availableBalance: null,
    bankName: 'HDFC',
    emailId,
    memo: upiRef !== null ? `UPI Ref: ${upiRef}` : null,
    upiRef,
    accountType: isCreditCard ? 'credit_card' : null,
    category: isCreditCard ? 'Credit Card Purchase' : type === 'income' ? 'UPI Credit' : 'UPI Debit',
    instrumentType: 'upi',
  };
}

/** Axis credit card, in the labelled layout. Always a debit. */
function parseAxis(body: string, emailId: string): ParsedTransaction | null {
  let amount = double(/Transaction Amount:\s*INR\s*([\d,]+\.?\d*)/i, body);
  amount ??= double(/INR\s*([\d,]+(?:\.\d{1,2})?)\s+spent/i, body);
  amount ??= double(/INR\s*([\d,]+\.?\d*)/i, body);
  if (amount === null) return null;

  const merchant = cleanMerchant(group(/Merchant Name:\s*([A-Za-z0-9][A-Za-z0-9 ._&/-]*?)\s*(?:Axis|Card|Date|Available|Total)/i, body));
  const card = group(/Credit Card No\.?\s*(XX\d{4})/i, body);

  const dateStr = group(/Date\s*&\s*Time:\s*(\d{2}-\d{2}-\d{4})/i, body);
  const timeStr = group(/(\d{2}:\d{2}:\d{2})\s*IST/, body);
  const date = withTime(parseEmailDate(dateStr) ?? new Date(), timeStr);

  const availLimit = double(/Available Limit\*?:\s*INR\s*([\d,]+\.?\d*)/i, body);

  return {
    amount,
    type: 'expense',
    merchant: merchant ? merchant : null,
    date,
    accountNumber: card,
    availableBalance: availLimit,
    bankName: 'Axis',
    emailId,
    accountType: 'credit_card',
    category: 'Credit Card Purchase',
    instrumentType: 'card',
  };
}

/** SBI credit card: "Rs.X spent on your SBI Credit Card ending 1157 at MERCHANT on DATE". Always a debit. */
function parseSbiCreditCard(body: string, emailId: string): ParsedTransaction | null {
  let amount = double(/(?:INR|Rs\.?)\s*([\d,]+(?:\.\d{1,2})?)\s+spent/i, body);
  amount ??= double(/(?:INR|Rs\.?)\s*([\d,]+(?:\.\d{1,2})?)/i, body);

  // A foreign-currency spend has no INR figure. Keep the foreign value and its currency.
  let currency: string | null = null;
  if (amount === null) {
    const fx = /\b(USD|EUR|GBP|AED|SGD|AUD|CAD|JPY|CHF|THB|MYR|HKD|CNY)\s*([\d,]+(?:\.\d{1,2})?)/i.exec(body);
    if (fx) {
      currency = fx[1].toUpperCase();
      amount = toNum(fx[2]);
    }
  }
  if (amount === null) return null;

  const cardDigits = group(/Credit Card ending\s+(\d{4})/i, body);
  const card = cardDigits !== null ? `XX${cardDigits}` : null;
  const lower = body.toLowerCase();

  // Two shapes: an e-mandate ("Transaction of USD23.60 at OPENAI *CHATGPT against E-mandate") and a normal spend ("at TWALLET on 10/06/26").
  const merchant =
    cleanMerchant(group(/Transaction of\s+\S+\s+at\s+([A-Za-z0-9][A-Za-z0-9 *_-]*?)\s+against\b/i, body)) ??
    cleanMerchant(group(/\bat\s+([A-Za-z0-9][A-Za-z0-9 .*_-]*?)\s+on\s+\d{2}[/-]\d{2}[/-]\d{2}/i, body));

  const dateStr = group(/on\s+(\d{2}[/-]\d{2}[/-]\d{2})\.?/, body);
  const isRecurring = lower.includes('mandate') || lower.includes('recurring');

  return {
    amount,
    type: 'expense',
    merchant: merchant ? merchant : null,
    date: parseEmailDate(dateStr) ?? new Date(),
    accountNumber: card,
    availableBalance: null,
    bankName: 'SBI',
    emailId,
    memo: currency !== null ? `${currency} ${amount.toFixed(2)}` : null,
    accountType: 'credit_card',
    category: isRecurring ? 'Recurring Payment' : 'Credit Card Purchase',
    instrumentType: 'card',
    currency: currency ?? 'INR',
    isRecurring,
  };
}

/** SBI savings or current account credit or debit: "Your A/C XXXXX383879 Credited INR …". */
function parseSbiAccount(body: string, emailId: string): ParsedTransaction | null {
  const lower = body.toLowerCase();
  const isCredit = lower.includes('credited');

  const amount = double(/(?:credited|debited)\s+(?:INR|Rs\.?|₹)\s*([\d,]+(?:\.\d{1,2})?)/i, body);
  if (amount === null) return null;

  const acctDigits = group(/A\/?C\s*[Xx*]*(\d{3,})/i, body);
  const acct = acctDigits === null ? null : `XX${acctDigits.length > 4 ? acctDigits.slice(-4) : acctDigits}`;

  const dateStr = group(/on\s+(\d{1,2}\/\d{1,2}\/\d{2,4})/i, body);
  const payee = cleanMerchant(group(/(?:from|to)\s+([A-Za-z][A-Za-z0-9.\s&/-]+?)\s*\.?\s*(?:Avl|$)/i, body));
  const bal = double(/Avl\s*Bal\.?\s*(?:INR|Rs\.?|₹)?\s*([\d,]+(?:\.\d{1,2})?)/i, body);

  return {
    amount,
    type: isCredit ? 'income' : 'expense',
    merchant: payee ? payee : null,
    date: parseEmailDate(dateStr) ?? new Date(),
    accountNumber: acct,
    availableBalance: bal,
    bankName: 'SBI',
    emailId,
    category: isCredit ? 'Account Credit' : 'Account Debit',
    instrumentType: 'transfer',
  };
}

/** DBT or government benefit credit. The payer is a scheme, so the merchant is a fixed label. */
function parseGovtCredit(body: string, emailId: string, emailDate: Date | null, senderEmail: string | null | undefined): ParsedTransaction | null {
  const amount = double(/(?:INR|Rs\.?|₹)\s*([\d,]+(?:\.\d{1,2})?)/i, body);
  if (amount === null) return null;

  const lower = body.toLowerCase();
  const isCredit = lower.includes('credited') || !lower.includes('debited');

  const acct = group(/(?:Acc(?:ount)?|A\/c)\.?\s*No\.?\s*[Xx*]*(\d{3,})/i, body);
  const dateStr = group(/(\d{1,2}\/\d{1,2}\/\d{2,4})/, body);

  return {
    amount,
    type: isCredit ? 'income' : 'expense',
    merchant: 'DBT/Govt Payment',
    date: parseEmailDate(dateStr) ?? emailDate ?? new Date(),
    accountNumber: acct !== null ? `XX${acct}` : null,
    availableBalance: null,
    bankName: bankFromSender(senderEmail) ?? detectBank(body)?.name ?? 'Bank',
    emailId,
    category: isCredit ? 'Income' : 'Other',
    instrumentType: 'transfer',
  };
}

/** HSBC credit card: "your Credit card no ending with 4482, has been used for INR X for payment to MERCHANT on DATE". */
function parseHsbcCreditCard(body: string, emailId: string): ParsedTransaction | null {
  const amount = double(/(?:INR|Rs\.?)\s*([\d,]+(?:\.\d{1,2})?)/i, body);
  if (amount === null) return null;

  const cardDigits = group(/ending with\s+(\d{4})/i, body);
  const payee = cleanMerchant(group(/payment to\s+([A-Za-z0-9][A-Za-z0-9 ./&'-]+?)\s+on\b/i, body));
  const dateStr = group(/on\s+(\d{1,2}\s+[A-Za-z]{3}\s+\d{4})/i, body);

  return {
    amount,
    type: 'expense',
    merchant: payee ? payee : null,
    date: parseEmailDate(dateStr) ?? new Date(),
    accountNumber: cardDigits !== null ? `XX${cardDigits}` : null,
    availableBalance: null,
    bankName: 'HSBC',
    emailId,
    accountType: 'credit_card',
    category: 'Credit Card Purchase',
    instrumentType: 'card',
  };
}

/** True when the sender address contains [part]. Used to route a bank by its sender. */
function isFrom(sender: string | null | undefined, part: string): boolean {
  return !!sender && sender.toLowerCase().includes(part);
}

// ── Universal parser ─────────────────────────────────────

function parseUniversal(body: string, rawBody: string, emailId: string, emailDate: Date | null, senderEmail: string | null | undefined, lower: string): ParsedTransaction | null {
  const amount = double(U_AMOUNT, body);
  if (amount === null) return null;

  const cls = classify(body);

  // The UPI party is read from the raw body first, where newlines still bound the name.
  const merchant =
    cleanMerchant(group(U_UPI_PARTY, rawBody)) ??
    cleanMerchant(group(U_UPI_PARTY, body)) ??
    cleanMerchant(group(U_MERCHANT, body)) ??
    cleanMerchant(group(MERCHANT_LABEL, body)) ??
    cleanInfo(group(INFO_LABEL, body));

  const dateStr = group(GENERIC_DATE, body);
  const account = group(U_ACCOUNT, body);
  const ref = group(U_REF, body) ?? group(HDFC_UPI_REF, body) ?? group(U_UPI_REF, body);

  // An offer with neither a card number nor a reference is dropped, so genuine alerts are never lost.
  const hasRealEvidence = account !== null || ref !== null;
  if (!hasRealEvidence && isPromotional(lower)) return null;

  const bankName = bankFromSender(senderEmail) ?? detectBank(body)?.name ?? 'Bank';

  return {
    amount,
    type: cls.type,
    merchant: merchant ? merchant : null,
    date: parseEmailDate(dateStr) ?? emailDate ?? new Date(),
    accountNumber: account !== null ? `XX${account}` : null,
    availableBalance: double(BALANCE, body),
    bankName,
    emailId,
    memo: ref !== null ? `Ref: ${ref}` : null,
    upiRef: ref,
    category: cls.category,
    instrumentType: cls.instrument,
    isRecurring: cls.recurring,
  };
}

/**
 * Parses one bank alert email. Returns null when the message is not a
 * transaction: a skip rule, a promo, or no amount.
 */
export function parseEmail({ body: rawBody, emailId, emailDate = null, senderEmail = null }: EmailInput): ParsedTransaction | null {
  try {
    const body = preprocess(rawBody);
    const lower = body.toLowerCase();
    const sender = senderEmail ?? null;

    // Pre-notices of an upcoming debit, and advisory or marketing notices, are not transactions.
    if (isUpcomingDebit(lower) || isAdvisory(lower)) return null;

    if (lower.includes('icici bank credit card') && lower.includes('has been used for a transaction')) {
      return parseIciciCreditCard(body, emailId);
    }

    if (lower.includes('received payment') && lower.includes('credit card') && lower.includes('icici')) {
      const parsed = parseIciciCardPayment(body, emailId);
      if (parsed) return parsed;
    }

    if (lower.includes('you have made an online') && lower.includes('towards') && lower.includes('icici')) {
      const parsed = parseIciciTransfer(body, emailId);
      if (parsed) return parsed;
    }

    if (
      lower.includes('icici') &&
      lower.includes('bank account') &&
      (lower.includes('has been credited') || lower.includes('has been debited')) &&
      lower.includes('info:')
    ) {
      const parsed = parseIciciAccountAlert(body, emailId);
      if (parsed) return parsed;
    }

    // HDFC credit is checked before the debit handler, because a UPI credit also contains "upi".
    const fromHdfc = isFrom(sender, 'hdfcbank');
    if (
      (lower.includes('has been successfully credited') || lower.includes('has been successfully added')) &&
      (lower.includes('hdfc') || lower.includes('account ending'))
    ) {
      const parsed = parseHdfcCredit(body, emailId, emailDate);
      if (parsed) return parsed;
    }

    if ((lower.includes('from your account ending') && lower.includes('towards vpa')) || (fromHdfc && lower.includes('upi') && lower.includes('debited'))) {
      const parsed = parseHdfc(body, emailId);
      if (parsed) return parsed;
    }

    const fromAxis = isFrom(sender, 'axis.bank.in');
    if (
      lower.includes('axis bank credit card transaction') ||
      (lower.includes('transaction amount') && lower.includes('merchant name') && lower.includes('axis')) ||
      (fromAxis && lower.includes('spent on credit card'))
    ) {
      return parseAxis(body, emailId);
    }

    if (isFrom(sender, 'sbicard.com') || ((lower.includes('sbi credit card') || lower.includes('sbi card')) && lower.includes('spent'))) {
      return parseSbiCreditCard(body, emailId);
    }

    const fromHsbc = isFrom(sender, 'hsbc');
    if ((fromHsbc || lower.includes('hsbc')) && lower.includes('credit card') && lower.includes('ending with') && lower.includes('used for')) {
      const parsed = parseHsbcCreditCard(body, emailId);
      if (parsed) return parsed;
    }

    if (lower.includes('dbt') || (lower.includes('govt') && lower.includes('payment'))) {
      const parsed = parseGovtCredit(body, emailId, emailDate, sender);
      if (parsed) return parsed;
    }

    const fromSbi = isFrom(sender, 'sbi');
    if (
      (fromSbi || lower.includes('-sbi')) &&
      /a\/?c\s*[x*]*\d/i.test(lower) &&
      (lower.includes('credited') || lower.includes('debited')) &&
      lower.includes('avl bal')
    ) {
      const parsed = parseSbiAccount(body, emailId);
      if (parsed) return parsed;
    }

    const fromKotak = isFrom(sender, 'kotak');
    if (
      (fromKotak || lower.includes('kotak')) &&
      lower.includes('upi') &&
      (lower.includes('upi payment') ||
        lower.includes('upi credit') ||
        lower.includes('made a upi') ||
        lower.includes('received a upi') ||
        lower.includes('kotak811'))
    ) {
      const parsed = parseKotakUpi(body, emailId, emailDate);
      if (parsed) return parsed;
    }

    return parseUniversal(body, rawBody, emailId, emailDate, sender, lower);
  } catch {
    return null;
  }
}

