import { cleanName, hashKey, toNum, type ParsedTransaction } from '../types';

/**
 * ICICI statement-row parser. Ported from the statement half of icici_parser.dart.
 * Takes one row already split into date, remarks, withdrawal, deposit and balance.
 */
export function parseIciciStatementRow(row: {
  date: string;
  remarks: string;
  withdrawal: string;
  deposit: string;
  balance: string;
}): ParsedTransaction | null {
  const w = row.withdrawal.replace(/,/g, '').trim();
  const d = row.deposit.replace(/,/g, '').trim();

  const isExpense = w !== '' && w !== '0' && (toNum(w) ?? 0) > 0;
  const amount = toNum(isExpense ? w : d) ?? 0;
  if (amount <= 0) return null;

  const merchant = extractMerchant(row.remarks);
  const method = extractMethod(row.remarks);
  // The 12-digit RRN in the remarks is the reference SMS and email imports capture,
  // so it doubles as the dedup key.
  const upiRef = /\b(\d{12})\b/.exec(row.remarks)?.[1] ?? null;

  return {
    amount,
    type: isExpense ? 'expense' : 'income',
    merchant,
    date: parseDotDate(row.date),
    accountNumber: null,
    availableBalance: toNum(row.balance.replace(/,/g, '').trim()),
    bankName: 'ICICI',
    emailId: `icici_stmt_${row.date}_${amount}_${hashKey(row.remarks)}`,
    memo: row.remarks.trim() === '' ? null : row.remarks.trim(),
    upiRef,
    category: guessCategory(merchant ?? '', row.remarks),
    instrumentType: instrument(method),
    isRecurring: method === 'NACH' || method === 'ECS',
  };
}

function extractMerchant(remarks: string): string | null {
  const r = remarks;
  const ru = remarks.toUpperCase();

  const upi = /UPI\/([^/]+)\//i.exec(r);
  if (r.toUpperCase().startsWith('UPI/') && upi) return cleanName(upi[1]);

  const ach = /^ACH\/([^/]+)/i.exec(r);
  if (ach) return cleanName(ach[1]);

  if (ru.includes('SALARY')) return 'Salary';
  const vsi = /VSI\/([A-Za-z ]+)/i.exec(r);
  if (vsi) return cleanName(vsi[1]);
  if (r.startsWith('MMT/') || r.includes('/IMPS/')) return 'IMPS Transfer';
  if (r.includes('INF/INFT') || ru.includes('/SELF')) return 'Self Transfer';
  if (r.startsWith('BIL/')) {
    if (ru.includes('LOAN')) return 'Loan EMI';
    if (ru.includes('BILLPAY')) return 'Card Bill Payment';
    return 'Bill Payment';
  }
  if (ru.includes('INT.COLL') || ru.includes('INT.PD')) return 'Interest';
  if (ru.startsWith('DCARDFEE')) return 'Card Fee';
  if (ru.startsWith('POSDEC')) return 'POS Charges';

  // A trailing UPI merchant, even when the line does not start with UPI/.
  if (upi) return cleanName(upi[1]);

  if (r.includes('ECSRTN') || r.includes('Debit trxn')) return 'ECS Debit';

  const first = r.trim().split(/\s+/)[0] ?? '';
  return first === '' ? null : cleanName(first);
}

function extractMethod(remarks: string): string {
  const r = remarks.toUpperCase();
  if (r.startsWith('UPI')) return 'UPI';
  if (r.startsWith('ACH') || r.startsWith('NACH')) return 'NACH';
  if (r.includes('NEFT')) return 'NEFT';
  if (r.includes('IMPS')) return 'IMPS';
  if (r.includes('ECSRTN') || r.includes('ECS')) return 'ECS';
  return 'Other';
}

function instrument(method: string): string {
  switch (method) {
    case 'UPI':
      return 'upi';
    case 'IMPS':
      return 'imps';
    case 'NEFT':
      return 'neft';
    case 'NACH':
    case 'ECS':
      return 'nach_ecs';
    default:
      return 'other';
  }
}

/** "25.05.2026" → Date. A bad cell gives 1970 rather than throwing mid-import. */
function parseDotDate(date: string): Date {
  const p = date.split('.');
  const d = new Date(Number(p[2]), Number(p[1]) - 1, Number(p[0]));
  return Number.isNaN(d.getTime()) ? new Date(1970, 0, 1) : d;
}

export function guessCategory(merchant: string, remarks: string): string {
  const m = merchant.toLowerCase();
  const r = remarks.toLowerCase();

  // Statement narrations first, most specific.
  if (m.includes('interest')) return 'Interest';
  if (has(m, ['card fee', 'pos charges', 'gst', 'charges'])) return 'Fees';
  if (m.includes('salary')) return 'Income';
  if (has(m, ['apollo', 'pharmacy', 'hospital', 'medical', 'clinic'])) return 'Health';
  if (has(m, ['hydmetro', 'metro'])) return 'Transport';

  if (has(m, ['swiggy', 'zomato', 'domino', 'pizza', 'food', 'restaurant', 'cafe', 'hotel', 'biryani', 'district d', 'cinepride'])) {
    return 'Food';
  }
  if (has(m, ['amazon', 'flipkart', 'myntra', 'nykaa', 'meesho', 'bigbasket', 'blinkit', 'zepto', 'instamart'])) {
    return 'Shopping';
  }
  if (has(m, ['netflix', 'hotstar', 'prime', 'spotify', 'youtube', 'google play', 'googleplay', 'cheq'])) {
    return 'Entertainment';
  }
  if (has(m, ['uber', 'ola', 'rapido', 'redbus', 'irctc', 'metro', 'petrol', 'fuel'])) return 'Transport';
  if (has(m, ['slice', 'razorpay', 'nach', 'ecs', 'emi', 'loan', 'repayment'])) return 'EMI';
  if (has(m, ['electricity', 'bescom', 'tpddl', 'water', 'gas', 'broadband', 'jio', 'airtel', 'vodafone'])) return 'Bills';
  if (r.includes('upi') && has(r, ['sent using', 'payment fr', 'self trans'])) return 'Transfer';

  return 'Other';
}

function has(text: string, keywords: string[]): boolean {
  return keywords.some((k) => text.includes(k));
}
