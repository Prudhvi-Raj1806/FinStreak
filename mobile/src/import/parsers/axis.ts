import { cleanName, hashKey, toNum, type ParsedTransaction } from '../types';

/**
 * Axis Bank PDF account-statement parser. Ported from axis_parser.dart.
 *
 * One transaction in the layout text:
 *   23-12-2025
 *   UPI/P2A/627977632071/BADVEETI
 *   /SBIN/Payment/ 59940.00            85402.68 3987
 *
 * The date starts the row, the particulars wrap across lines, and the line that
 * ends with "amount balance branch" closes it. Debit and credit columns collapse
 * in extraction, so direction comes from the running-balance delta, seeded by
 * "OPENING BALANCE".
 */

const DATE_LINE = /^\s*(\d{2})-(\d{2})-(\d{4})\b(.*)$/;
const OPENING = /OPENING BALANCE\s+([\d,]+\.\d{2})/i;
const AMOUNTS = /([\d,]+\.\d{2})\s+([\d,]+\.\d{2})\s+\d{1,5}\s*$/;

export function parseAxisStatement(rawText: string): ParsedTransaction[] {
  const lines = rawText.split(/\r\n|\r|\n/);

  const acctRaw = /Account No[:\s]+(\d{4,})/i.exec(rawText)?.[1];
  const account = acctRaw && acctRaw.length >= 4 ? `XX${acctRaw.slice(-4)}` : null;

  let prevBalance: number | null = toNum(OPENING.exec(rawText)?.[1]);

  const anchors: number[] = [];
  lines.forEach((line, i) => {
    if (DATE_LINE.test(line)) anchors.push(i);
  });

  const rows: ParsedTransaction[] = [];
  for (let k = 0; k < anchors.length; k++) {
    const i = anchors[k];
    const end = k + 1 < anchors.length ? anchors[k + 1] : lines.length;
    const m = DATE_LINE.exec(lines[i])!;
    const date = new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]));

    // Walk the date line's own tail, then the following lines, until the line
    // that carries the amount and balance. This handles one-line and wrapped rows.
    const particularsParts: string[] = [];
    let amountStr: string | undefined;
    let balanceStr: string | undefined;
    for (let j = i; j < end; j++) {
      const ln = j === i ? m[4] : lines[j];
      const am = AMOUNTS.exec(ln);
      if (am) {
        amountStr = am[1];
        balanceStr = am[2];
        particularsParts.push(ln.slice(0, am.index));
        break;
      }
      particularsParts.push(ln);
    }

    const amount = toNum(amountStr);
    const balance = toNum(balanceStr);
    if (amount === null || balance === null || amount <= 0) continue;

    const particulars = particularsParts.join(' ').replace(/\s+/g, ' ').trim();

    // Up is a credit (income), down is a debit. With no opening balance, assume a debit.
    const isIncome = prevBalance !== null ? balance > prevBalance : false;
    prevBalance = balance;

    const merchant = extractMerchant(particulars);
    const ref = extractRef(particulars);

    rows.push({
      amount,
      type: isIncome ? 'income' : 'expense',
      merchant,
      date,
      accountNumber: account,
      availableBalance: balance,
      bankName: 'Axis',
      // The running balance keeps identical same-day rows (two DD charges, a
      // charge and its refund) distinct, so the import does not drop one as a dupe.
      emailId: `axis_stmt_${m[1]}${m[2]}${m[3]}_${amountStr}_${balanceStr}_${ref ?? hashKey(particulars)}`,
      memo: particulars === '' ? null : particulars,
      upiRef: ref,
      // No category here on purpose: the classifier matches the merchant at import.
      instrumentType: instrument(particulars),
    });
  }
  return rows;
}

function extractMerchant(p: string): string | null {
  const upi = /UPI\/P2[AM]\/\d+\/([^/]+)/i.exec(p);
  if (upi) return cleanName(upi[1]);

  if (/Int\.Pd/i.test(p)) return 'Interest Earned';
  if (/Int\.Coll/i.test(p)) return 'Interest Charged';
  if (p.toUpperCase().includes('OUTWARD REM')) return 'Outward Remittance';

  const neft = /NEFT\/[A-Z0-9]+\/([^/]+)/i.exec(p);
  if (neft) return cleanName(neft[1]);

  const first = p.split('/')[0].trim();
  return first === '' ? null : cleanName(first);
}

function extractRef(p: string): string | null {
  const upi = /UPI\/P2[AM]\/(\d+)/i.exec(p);
  if (upi) return upi[1];
  const neft = /NEFT\/([A-Z0-9]+)/i.exec(p);
  return neft ? neft[1] : null;
}

function instrument(p: string): string {
  const u = p.toUpperCase();
  if (u.includes('UPI/')) return 'upi';
  if (u.includes('NEFT')) return 'neft';
  if (u.includes('IMPS')) return 'imps';
  if (u.includes('RTGS')) return 'rtgs';
  return 'transfer';
}
