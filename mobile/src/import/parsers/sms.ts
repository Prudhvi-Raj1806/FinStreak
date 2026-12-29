import { toNum, type ParsedTransaction } from '../types';

/**
 * Bank SMS parser. Ported from sms_parser_service.dart. It classifies the body by
 * keyword into a category, instrument and direction, then pulls out the amount,
 * merchant, reference, VPA, account and date.
 */

/** Sender-ID pattern → bank. Senders are `XX-BANKCODE`; the operator prefix varies. */
const SENDER_PATTERNS: [RegExp, string][] = (
  [
    [String.raw`^[A-Z]{2}-(SBIINB|SBINBK|SBIPSG|SBIUPI|SBIBNK|SBIBK|CBSSBI|ATMSBI|SBYONO)$`, 'State Bank of India'],
    [String.raw`^[A-Z]{2}-(BOBSMS|BOBALT|BOBCRD)$`, 'Bank of Baroda'],
    [String.raw`^[A-Z]{2}-(BOIIND|BOIALT)$`, 'Bank of India'],
    [String.raw`^[A-Z]{2}-(MAHABK|BOMALT)$`, 'Bank of Maharashtra'],
    [String.raw`^[A-Z]{2}-(CANBNK|CANARA)$`, 'Canara Bank'],
    [String.raw`^[A-Z]{2}-(CBINBK|CBISMS)$`, 'Central Bank of India'],
    [String.raw`^[A-Z]{2}-(INDBNK|INDIAN)$`, 'Indian Bank'],
    [String.raw`^[A-Z]{2}-(IOB[A-Z]{2,4}|INDOV[A-Z]?|INDOVB)$`, 'Indian Overseas Bank'],
    [String.raw`^[A-Z]{2}-(PNBALT|PNBSMS)$`, 'Punjab National Bank'],
    [String.raw`^[A-Z]{2}-(PSBALT|PSBSMS)$`, 'Punjab & Sind Bank'],
    [String.raw`^[A-Z]{2}-(UCOBNK|UCOALT)$`, 'UCO Bank'],
    [String.raw`^[A-Z]{2}-(UNIONB|UBIIND)$`, 'Union Bank of India'],
    [String.raw`^[A-Z]{2}-(AXISBK|AXISBN)$`, 'Axis Bank'],
    [String.raw`^[A-Z]{2}-(BANDHN|BDBANK)$`, 'Bandhan Bank'],
    [String.raw`^[A-Z]{2}-(CSBBNK|CSBALT)$`, 'CSB Bank'],
    [String.raw`^[A-Z]{2}-(CUBBNK|CUBALT)$`, 'City Union Bank'],
    [String.raw`^[A-Z]{2}-(DCBBNK|DCBALT)$`, 'DCB Bank'],
    [String.raw`^[A-Z]{2}-(DLXBNK|DHANBK)$`, 'Dhanlaxmi Bank'],
    [String.raw`^[A-Z]{2}-(FEDBNK|FEDALT)$`, 'Federal Bank'],
    [String.raw`^[A-Z]{2}-(HDFCBK|HDFCCC)$`, 'HDFC Bank'],
    [String.raw`^[A-Z]{2}-(ICICI[A-Z]{0,2})$`, 'ICICI Bank'],
    [String.raw`^[A-Z]{2}-(IDBIBK|IDBIAL)$`, 'IDBI Bank'],
    [String.raw`^[A-Z]{2}-(IDFCFB|IDFCBK)$`, 'IDFC First Bank'],
    [String.raw`^[A-Z]{2}-(INDUSB|IIBANK)$`, 'IndusInd Bank'],
    [String.raw`^[A-Z]{2}-(JKBANK|JKBALT)$`, 'J&K Bank'],
    [String.raw`^[A-Z]{2}-(KARBK|KTKBK)$`, 'Karnataka Bank'],
    [String.raw`^[A-Z]{2}-(KVBANK|KVBALT)$`, 'Karur Vysya Bank'],
    [String.raw`^[A-Z]{2}-(KOTAKB|KOTAKC)$`, 'Kotak Mahindra Bank'],
    [String.raw`^[A-Z]{2}-(NAINBK|NTBANK)$`, 'Nainital Bank'],
    [String.raw`^[A-Z]{2}-(RBLBNK|RBLCAR)$`, 'RBL Bank'],
    [String.raw`^[A-Z]{2}-(SIBBNK|SIBALT)$`, 'South Indian Bank'],
    [String.raw`^[A-Z]{2}-(TMBANK|TMBALT)$`, 'Tamilnad Mercantile Bank'],
    [String.raw`^[A-Z]{2}-(YESBNK|YESBKC)$`, 'YES Bank'],
    [String.raw`^[A-Z]{2}-(AUBANK|AUSFBK)$`, 'AU Small Finance Bank'],
    [String.raw`^[A-Z]{2}-(CAPSFB|CAPBNK)$`, 'Capital Small Finance Bank'],
    [String.raw`^[A-Z]{2}-(EQTSFB|EQUITB)$`, 'Equitas Small Finance Bank'],
    [String.raw`^[A-Z]{2}-(ESAFBK|ESAFSF)$`, 'ESAF Small Finance Bank'],
    [String.raw`^[A-Z]{2}-(JANASB|JANABK)$`, 'Jana Small Finance Bank'],
    [String.raw`^[A-Z]{2}-(NESFBK|NORTHE)$`, 'North East Small Finance Bank'],
    [String.raw`^[A-Z]{2}-(SHIVBK|SHVSFB)$`, 'Shivalik Small Finance Bank'],
    [String.raw`^[A-Z]{2}-(SURYBK|SURYSF)$`, 'Suryoday Small Finance Bank'],
    [String.raw`^[A-Z]{2}-(UJJIVN|UJJSFB)$`, 'Ujjivan Small Finance Bank'],
    [String.raw`^[A-Z]{2}-(UNITYB|UNTSFB)$`, 'Unity Small Finance Bank'],
    [String.raw`^[A-Z]{2}-(UTKARS|UTKSFB)$`, 'Utkarsh Small Finance Bank'],
    [String.raw`^[A-Z]{2}-(AIRBNK|AIRTEL)$`, 'Airtel Payments Bank'],
    [String.raw`^[A-Z]{2}-(IPPBNK|INDPST)$`, 'India Post Payments Bank'],
    [String.raw`^[A-Z]{2}-(FINOBK|FINOPB)$`, 'Fino Payments Bank'],
    [String.raw`^[A-Z]{2}-(JIOBNK|JIOPAY)$`, 'Jio Payments Bank'],
    [String.raw`^[A-Z]{2}-(NSDLBK|NSDLPB)$`, 'NSDL Payments Bank'],
    [String.raw`^[A-Z]{2}-(PAYTMB|PAYTMM)$`, 'Paytm Payments Bank'],
    [String.raw`^[A-Z]{2}-(SCBANK|STANCH)$`, 'Standard Chartered Bank'],
    [String.raw`^[A-Z]{2}-(HSBCIN|HSBCBK)$`, 'HSBC India'],
    [String.raw`^[A-Z]{2}-(DBSBNK|DBSIND)$`, 'DBS Bank India'],
    [String.raw`^[A-Z]{2}-(DEUTBK|DBKIND)$`, 'Deutsche Bank India'],
    [String.raw`^[A-Z]{2}-(CITIBK|CITICD)$`, 'Citibank India'],
    [String.raw`^[A-Z]{2}-(AMEXIN|AMEXCD)$`, 'American Express India'],
    [String.raw`^[A-Z]{2}-(SBICRD|SBICAR)$`, 'SBI Card'],
    [String.raw`^[A-Z]{2}-(BOAIND|BAMLTD)$`, 'Bank of America India'],
    [String.raw`^[A-Z]{2}-(BARCBK|BARCLY)$`, 'Barclays Bank India'],
    [String.raw`^[A-Z]{2}-(JPMBNK|JPMCHS)$`, 'JPMorgan Chase Bank India'],
  ] as [string, string][]
).map(([p, bank]) => [new RegExp(p, 'i'), bank]);

/** Messages that are alerts but not transactions. They are skipped entirely. */
const SKIP_PHRASES = [
  'balance enquiry',
  'balance inquiry',
  'no amount debited',
  'no debit made',
  'no charge posted',
  'collect request',
  'pending for your approval',
  'do not share upi pin',
  'transaction declined',
  'card declined',
  'failed transaction',
  'declined',
  // OTP and verification codes. Money has not moved.
  'one-time password',
  'one time password',
  'otp for',
  'is otp',
  'otp is',
  'otps are secret',
  'do not disclose',
  'do not share',
  // Bill-due reminders. Nothing has been debited yet.
  'due for payment',
  'ignore if already paid',
  'is due on',
  'bill is due',
  'payment is due',
  'last date to pay',
  'pay your bill',
  'kindly pay',
  'will be debited',
  'will be deducted',
  'will be charged',
  // Marketing and loan promos. They mention an amount, but no money moved.
  'pre-approved',
  'pre approved',
  'preapproved',
  'pre-qualified',
  'apply now',
  'apply for',
  'click here',
  'tap:',
  'tap here',
  'lowest interest',
  'instant loan',
  'loan offer',
  'eligible for a',
  'avail now',
  't&c apply',
  'recharge now',
  'data is consumed',
];

/** Full bank names, for branded senders that are not DLT short codes. */
const SENDER_NAMES: [string, string][] = [
  ['indian overseas', 'Indian Overseas Bank'],
  ['state bank of india', 'State Bank of India'],
  ['icici bank', 'ICICI Bank'],
  ['hdfc bank', 'HDFC Bank'],
  ['axis bank', 'Axis Bank'],
  ['kotak', 'Kotak Mahindra Bank'],
  ['idfc first', 'IDFC First Bank'],
  ['indusind', 'IndusInd Bank'],
  ['yes bank', 'YES Bank'],
  ['canara bank', 'Canara Bank'],
  ['bank of baroda', 'Bank of Baroda'],
  ['union bank', 'Union Bank of India'],
  ['punjab national', 'Punjab National Bank'],
  ['bank of india', 'Bank of India'],
  ['hsbc', 'HSBC India'],
];

function bankFromName(sender: string): string | null {
  const s = sender.toLowerCase();
  for (const [key, bank] of SENDER_NAMES) {
    if (s.includes(key)) return bank;
  }
  return null;
}

/** True when the sender pattern matches, allowing a missing operator prefix and a DLT suffix. */
function matches(regex: RegExp, sender: string): boolean {
  const s = sender.toUpperCase().trim().replace(/-[A-Z]$/, '');
  return regex.test(s) || regex.test(`XX-${s}`);
}

export function isBankSms(sender: string): boolean {
  return SENDER_PATTERNS.some(([re]) => matches(re, sender)) || bankFromName(sender) !== null;
}

export function bankNameForSender(sender: string): string {
  for (const [re, bank] of SENDER_PATTERNS) {
    if (matches(re, sender)) return bank;
  }
  return bankFromName(sender) ?? 'Unknown Bank';
}

// A click-through link: http(s):// or a bare domain.tld/path. Marketing always has one.
const LINK = /https?:\/\/|[a-z0-9][a-z0-9.-]*\.[a-z]{2,}\/\S/i;
const TXN_VERB = /\b(spent|debited|credited|withdrawn|deposited|purchase|paid|sent|received|transferred|transfer)\b/i;
const MASKED_ACCT = /(?:card|a\/?c|account)\s*(?:no\.?)?\s*[x*]*\d{2,}/i;

/** True when the body clearly describes a transaction: a debit or credit verb plus a masked account or a balance. */
function hasTxnEvidence(lower: string): boolean {
  return (
    TXN_VERB.test(lower) &&
    (MASKED_ACCT.test(lower) ||
      lower.includes('avl bal') ||
      lower.includes('avl lmt') ||
      lower.includes('avbl') ||
      lower.includes('available limit') ||
      lower.includes('available balance'))
  );
}

export interface SmsInput {
  body: string;
  sender: string;
  smsId: string;
  date: Date;
}

export function parseSms({ body, sender, smsId, date }: SmsInput): ParsedTransaction | null {
  try {
    const b = body.toLowerCase();

    // Skip promos and reminders. A click-through link usually means marketing, so drop
    // links too, unless the message has clear transaction evidence.
    if (SKIP_PHRASES.some((p) => b.includes(p))) return null;
    if (LINK.test(b) && !hasTxnEvidence(b)) return null;

    // Amount: currency-prefixed first, then the SBI UPI form "debited by 6000.00".
    let amountStr = /(?:INR|Rs\.?|₹)\s*([\d,]+(?:\.\d{1,2})?)/i.exec(body)?.[1];
    amountStr ??= /(?:debited|credited|deposited)\s+by\s+([\d,]+(?:\.\d{1,2})?)/i.exec(body)?.[1];
    if (amountStr === undefined) return null;
    const amount = toNum(amountStr);
    if (amount === null) return null;

    const cls = classify(b);
    // A mandate setup (created, registered, modified) is not a transaction. Nothing is debited until it runs.
    if (cls.instrument === 'upi_mandate') return null;
    const type: 'expense' | 'income' = cls.direction === 'debit' ? 'expense' : 'income';

    let merchant = extractMerchant(body);
    const vpa = /([a-z0-9._-]+@[a-z]{2,})/i.exec(body)?.[1] ?? null;
    // No named payee (a phone-number VPA, say): show the VPA rather than a blank merchant.
    merchant ??= vpa;

    let ref = /(?:UPI\s*Ref|IMPS\s*Ref|Mandate\s*Ref|UTR|Cheque\s*no\.?|Ref\s*no\.?|Ref)\s*[:\s]*([0-9]{4,})/i.exec(body)?.[1];
    // IOB credit form "[UPI/897933 ]".
    ref ??= /\[UPI\/(\d+)\s*\]/i.exec(body)?.[1];
    // Axis form "UPI/P2M/617828965626/<merchant>".
    ref ??= /UPI\/(?:P2M|P2A|P2P)\/(\d+)/i.exec(body)?.[1];
    // ICICI internal transfer "INF*INFT*000088724565*Self".
    ref ??= /INFT\*(\d+)/i.exec(body)?.[1];

    const account = extractAccount(body);
    const parsedDate = extractDate(body) ?? date;

    // A credit-card spend: "credit card", or an available limit (bank accounts say
    // "avl bal", cards say "avl lmt").
    const isCreditCard = b.includes('credit card') || b.includes('avl lmt') || b.includes('available limit');

    return {
      amount,
      type,
      merchant,
      date: parsedDate,
      accountNumber: account,
      availableBalance: null,
      bankName: bankNameForSender(sender),
      emailId: smsId,
      accountType: isCreditCard ? 'credit_card' : null,
      upiRef: ref ?? null,
      upiVpa: vpa,
      category: isCreditCard && type === 'expense' ? 'Credit Card Purchase' : cls.category,
      instrumentType: cls.instrument,
      isRecurring: cls.recurring,
    };
  } catch {
    return null;
  }
}

interface Classification {
  category: string;
  instrument: string;
  direction: 'debit' | 'income';
  recurring: boolean;
}

/** Ordered from specific to generic. The first match wins. */
function classify(b: string): Classification {
  const has = (s: string) => b.includes(s);
  const recurring =
    has('emi') || has('autopay') || has('mandate') || has('nach') || has('ecs') || has('standing instruction');
  const t = (category: string, instrument: string, direction: 'debit' | 'income', r = false): Classification => ({
    category,
    instrument,
    direction,
    recurring: r,
  });

  // UPI or e-mandate setup: a standing instruction, not a debit. Mandate executions ("debited") still count as expenses.
  if (
    has('mandate') &&
    !has('debited') &&
    !has('deducted') &&
    (has('created') || has('cancelled') || has('registered') || has('modified') || has('paused') || has('e-mandate'))
  ) {
    return t('UPI Mandate Setup', 'upi_mandate', 'debit', true);
  }
  if (has('fastag') || has('toll plaza')) return t('FASTag Debit', 'fastag', 'debit');

  if (has('atm') && has('reversal')) return t('ATM Reversal', 'atm', 'income');
  if (has('atm') && (has('cash deposit') || has('cdm'))) return t('ATM Cash Deposit', 'atm', 'income');
  if (has('atm') && (has('withdrawn') || has('withdrawal') || has('cash withdrawal'))) {
    return t('ATM Withdrawal', 'atm', 'debit');
  }

  if (has('bbps') || has('bill payment')) return t('BBPS Bill Payment', 'bbps', 'debit', recurring);

  if ((has('upi') && has('autopay')) || has('upi autopay') || (has('autopay') && has('mandate'))) {
    return t('UPI AutoPay Mandate Debit', 'upi_autopay', 'debit', true);
  }

  if (has('nach') || has('ecs')) {
    // NACH can be a credit too: dividends, refunds, salary.
    const credit = has('credit') && !has('debit');
    return credit ? t('NACH/ECS Credit', 'nach_ecs', 'income', true) : t('NACH/ECS Debit', 'nach_ecs', 'debit', true);
  }

  if (has('loan emi') || (has('emi') && has('debited'))) return t('Loan EMI Debit', 'loan', 'debit', true);
  if (has('disbursed') || (has('loan amount') && has('credited'))) return t('Loan Disbursement', 'loan', 'income');
  if (has('loan account') && has('credited')) return t('Loan Payment Credit', 'loan', 'income');
  if (has('overdue') || has('penal')) return t('Loan Overdue/Charges', 'loan', 'debit');

  if (has('upi') && (has('refund') || has('reversal'))) return t('UPI Refund/Reversal', 'upi', 'income');
  if (has('upi') && (has('credited') || has('received'))) return t('UPI Credit', 'upi', 'income');
  if (has('upi') && (has('debited') || has('paid') || has('sent'))) return t('UPI Debit', 'upi', 'debit');

  if (has('imps') && has('credited')) return t('IMPS Credit', 'imps', 'income');
  if (has('imps') && has('debited')) return t('IMPS Debit', 'imps', 'debit');

  if ((has('neft') || has('rtgs')) && (has('credited') || has('utr'))) return t('NEFT/RTGS Credit', 'neft_rtgs', 'income');
  if ((has('neft') || has('rtgs')) && has('debited')) return t('NEFT Debit', 'neft', 'debit');

  if (has('credit card') && has('refund')) return t('Credit Card Refund', 'credit_card', 'income');
  if (has('credit card') && has('credited') && has('outstanding')) {
    return t('Credit Card Bill Payment', 'credit_card', 'income');
  }
  if (has('credit card') && (has('spent') || has('payment made'))) return t('Credit Card Purchase', 'credit_card', 'debit');

  if (has('tap & pay') || has('contactless')) return t('Debit Card Contactless', 'debit_card', 'debit');
  if (has('debit card') && has('online')) return t('Debit Card Online', 'debit_card', 'debit');
  if (has('debit card') && (has('spent') || has('alert'))) return t('Debit Card POS', 'debit_card', 'debit');

  if (has('wallet') || has('ppi')) return t('Wallet/PPI Debit', 'wallet', 'debit');

  if (has('cashback') || has('reward')) return t('Cashback/Reward Credit', 'other', 'income');

  if (has('cheque')) return t('Cheque', 'cheque', has('debit') ? 'debit' : 'income');

  if (has('interest') && has('credited')) return t('Interest Credit', 'interest', 'income');

  if (has('charges') || (has('gst') && has('debited'))) return t('Bank Charges', 'charge', 'debit');

  if (has('cash deposit') && has('branch')) return t('Cash Deposit Branch', 'cash', 'income');
  if (has('cash withdrawal') && has('branch')) return t('Cash Withdrawal Branch', 'cash', 'debit');

  if (has('reversal') || (has('refund') && !has('upi'))) return t('Reversal/Refund Credit', 'other', 'income');

  if (has('credited') && (has('salary') || has('info:') || has('amount received'))) {
    return t('Account Credit', 'other', 'income');
  }
  if (has('debited') && (has('info:') || has('payment to'))) return t('Account Debit', 'other', 'debit');

  if (has('credited') || has('received') || has('deposited')) return t('Account Credit', 'other', 'income', recurring);
  if (has('debited') || has('spent') || has('withdrawn') || has('paid') || has('sent')) {
    return t('Account Debit', 'other', 'debit', recurring);
  }
  // An amount with no direction word is taken as an expense alert.
  return t('Transaction', 'other', 'debit', recurring);
}

/** The first pattern that yields a usable name wins. Each pattern is case-insensitive. */
const MERCHANT_PATTERNS: RegExp[] = [
  /UPI\/(?:P2M|P2A|P2P)\/[A-Za-z0-9]+\/([A-Za-z][A-Za-z0-9 .&_-]+?)(?:\s+Not you|[/\n]|$)/i,
  /INFT\*\d+\*([A-Za-z][A-Za-z0-9 ]*?)(?:\.|$)/i,
  /(?:NACH|ECS)[-/ ]+([A-Za-z][A-Za-z0-9 .&_-]+?)\s+(?:of|on)\b/i,
  /ACH\*([A-Za-z][A-Za-z0-9 .&_-]+?)\s*(?:\.|\s+Av(?:l|bl|ailable)\b|$)/i,
  /from\s+([A-Za-z][A-Za-z .]+?)-(?:\d{6,}|[A-Za-z0-9._-]+[@¡])/i,
  /Info:\s*payment to\s+([A-Za-z0-9 .&_-]+?)(?:\s+on|\s+ref|\s+from|\.|$)/i,
  /towards\s+([A-Za-z0-9 .&_-]+?)(?:\s+on|\s+ref|\s+from|\.|$)/i,
  /at\s+([A-Za-z0-9 .&_-]+?)\s+on\s+\d/i,
  /\bat\s+([A-Za-z][A-Za-z0-9 .&_-]+?)\s*(?:\.|\s+Av(?:l|bl|ailable)\b|$)/i,
  /\d{2}:\d{2}:\d{2}\s+([A-Za-z][A-Za-z0-9 .&@_-]+?)\s+Av(?:l|bl|ailable)\b/i,
  /(?:to|from)\s+(?:VPA\s+)?([A-Za-z0-9._-]+)@[A-Za-z]/i,
  /\]\s*([A-Za-z][A-Za-z .]+?)\s+on\b/i,
  /payee\s+([A-Za-z .]+?)\s+for\b/i,
  /(?:to|from)\s+([A-Za-z0-9 .&_-]+?)(?:\s+on|\s+via|\s+ref|\s+from|\.|$)/i,
  /\(([A-Za-z0-9 .&_-]+)\)/i,
];

function extractMerchant(body: string): string | null {
  for (const p of MERCHANT_PATTERNS) {
    const g = p.exec(body)?.[1]?.trim();
    // Collapse internal spaces, and reject a number or a reference such as "UPI Ref No 6362": neither is a merchant.
    if (g && g !== '' && !/^\d+$/.test(g) && !/^(?:[a-z]+\s+)?ref\b/i.test(g)) return g.replace(/\s+/g, ' ');
  }
  return null;
}

function extractAccount(body: string): string | null {
  const digits =
    /(?:A\/c|A\/C|Acc|account|AC)\s*(?:no\.?:?\s*)?[Xx*]*(\d{3,4})/i.exec(body)?.[1] ??
    /(?:ending|card)\s*(?:no\.?)?\s*[Xx*]*(\d{4})/i.exec(body)?.[1] ??
    // IOB-style "a/c XXXXX94".
    /a\/c\s+[Xx*]+(\d{2,})/i.exec(body)?.[1] ??
    // IOB credit form "SB-xxx8594".
    /(?:SB|CA|OD)-?[Xx]+(\d{4})/i.exec(body)?.[1];
  return digits !== undefined ? `XX${digits}` : null;
}

const MONTHS: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12,
};

/** The date, or null when there is no such day (month 13, 31 February). */
function realDate(year: number, month: number, day: number): Date | null {
  const d = new Date(year < 100 ? 2000 + year : year, month - 1, day);
  return d.getMonth() === month - 1 && d.getDate() === day ? d : null;
}

/**
 * The date written in the message: 03-Jun-2026, 08Jun26, 3 June 2026, 2026-06-13,
 * 13-06-26, 13/06/2026 or 13.06.26. Days come before months, as Indian banks write them.
 * The APK missed 13-06-26 and read 13/06/2026 as 2020. A pasted message has no
 * received time to fall back on, so the date in the text has to be right.
 */
function extractDate(body: string): Date | null {
  for (const m of body.matchAll(/(?:^|\D)(\d{1,2})[-\s]?([A-Za-z]{3})[a-z]*[-\s,]{0,2}(\d{4}|\d{2})(?!\d)/g)) {
    const month = MONTHS[m[2].toLowerCase()];
    const date = month === undefined ? null : realDate(Number(m[3]), month, Number(m[1]));
    if (date) return date;
  }
  for (const m of body.matchAll(/(?:^|\D)(\d{4})-(\d{2})-(\d{2})(?!\d)/g)) {
    const date = realDate(Number(m[1]), Number(m[2]), Number(m[3]));
    if (date) return date;
  }
  for (const m of body.matchAll(/(?:^|\D)(\d{1,2})([-/.])(\d{1,2})\2(\d{4}|\d{2})(?!\d)/g)) {
    const date = realDate(Number(m[4]), Number(m[3]), Number(m[1]));
    if (date) return date;
  }
  return null;
}
