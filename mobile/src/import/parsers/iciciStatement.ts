import { toNum, type ParsedTransaction } from '../types';
import { parseIciciStatementRow } from './icici';

/**
 * Splits the layout text of an ICICI savings-account statement into rows, then
 * parses them. Ported from icici_statement_extractor.dart. Two layouts:
 *   A: the "OpTransactionHistory" export, "<serial> <dd.mm.yyyy> … amount balance".
 *   B: the monthly e-statement, "<dd-mm-yyyy>" lines with concatenated cells.
 * Direction comes from the running-balance delta in both.
 */

export interface IciciStatementRow {
  date: string; // "25.05.2026"
  remarks: string;
  withdrawal: string; // amount or ''
  deposit: string; // amount or ''
  balance: string;
}

const ANCHOR_A = /^\s*(\d{1,4})\s+(\d{2}\.\d{2}\.\d{4})\b(.*)$/;
const ANCHOR_B = /^\s*(\d{2})-(\d{2})-(\d{4})\b(.*)$/;
const MONEY = /\d[\d,]*\.\d{2}/g;
const MODE_B = /^\s*(MOBILE BANKING|NET BANKING|INTERNET BANKING|CMS TRANSACTION)\s*/i;
// Page furniture inside the transaction region. Never part of a real row.
const NOISE_B = /(Total:|Page \d+ of|DATEMODE|Statement of Transactions|Never share|www\.icici|Dial your Bank|Sincerely|Team ICICI|Legends for|Account Related|This is a|Customers are|Registered Office|Corporate Office)/i;
// Lines inside the transaction band that are furniture, not remarks.
const NOISE = /(www\.icici|dial your bank|never share|legends for|page \d|transaction remarks|cheque number|withdrawal|deposit\b|balance\b|s no\.|statement of transactions|base branch|statement summary|account holders|account type|account details)/i;

export function extractIciciRows(layoutText: string): IciciStatementRow[] {
  const lines = layoutText.split(/\r\n|\r|\n/);

  // Monthly e-statements use dash dates and a DEPOSITS/WITHDRAWALS header with a
  // "B/F" opening balance. The export uses "<serial> <dd.mm.yyyy>" rows.
  const looksLikeB =
    lines.some((l) => ANCHOR_B.test(l)) && (layoutText.includes('B/F') || /DEPOSITS\s+WITHDRAWALS/i.test(layoutText));
  return looksLikeB ? extractFormatB(lines) : extractFormatA(lines);
}

function extractFormatA(lines: string[]): IciciStatementRow[] {
  const anchors: number[] = [];
  lines.forEach((l, i) => {
    if (ANCHOR_A.test(l)) anchors.push(i);
  });

  const rows: IciciStatementRow[] = [];
  let prevBalance: number | null = null;

  for (let k = 0; k < anchors.length; k++) {
    const i = anchors[k];
    const m = ANCHOR_A.exec(lines[i])!;
    const date = m[2];
    const tail = m[3];

    const nums = [...tail.matchAll(MONEY)].map((e) => e[0]);
    if (nums.length < 2) continue; // need at least an amount and a balance

    const balanceStr = nums[nums.length - 1];
    const amountStr = nums[nums.length - 2];
    const balance = toNum(balanceStr);
    if (balance === null) continue;

    let isDeposit: boolean;
    if (prevBalance !== null) {
      isDeposit = balance > prevBalance;
    } else {
      // First row: the deposit column sits right of the withdrawal column, so a
      // small gap between amount and balance means a deposit.
      const aEnd = tail.indexOf(amountStr) + amountStr.length;
      const bStart = tail.lastIndexOf(balanceStr);
      isDeposit = bStart - aEnd <= 8;
    }
    prevBalance = balance;

    rows.push({
      date,
      remarks: collectRemarks(lines, i, k, anchors),
      withdrawal: isDeposit ? '' : amountStr.replace(/,/g, ''),
      deposit: isDeposit ? amountStr.replace(/,/g, '') : '',
      balance: balanceStr.replace(/,/g, ''),
    });
  }
  return rows;
}

// Format B: the monthly e-statement. The text extractor concatenates the cells
// ("220.00321.15") and puts the date on its own line, so each block is worked
// out from the balance delta. The "B/F" row seeds the first balance.
function extractFormatB(lines: string[]): IciciStatementRow[] {
  const anchors: number[] = [];
  lines.forEach((l, i) => {
    if (ANCHOR_B.test(l)) anchors.push(i);
  });

  const rows: IciciStatementRow[] = [];
  let prevBalance: number | null = null;

  for (let k = 0; k < anchors.length; k++) {
    const i = anchors[k];
    const end = k + 1 < anchors.length ? anchors[k + 1] : lines.length;
    const m = ANCHOR_B.exec(lines[i])!;
    const date = `${m[1]}.${m[2]}.${m[3]}`;

    // The block runs from the anchor's tail to the next date, or to the first
    // page-furniture line, so page totals and the footer stay out of the balance chain.
    const blockLines = [m[4]];
    for (let j = i + 1; j < end; j++) {
      if (NOISE_B.test(lines[j])) break;
      blockLines.push(lines[j]);
    }
    const block = blockLines.join(' ');
    const money = [...block.matchAll(MONEY)].map((e) => e[0]);

    // The opening balance seeds the delta. It is not a transaction.
    if (block.includes('B/F')) {
      if (money.length > 0) prevBalance = toNum(money[money.length - 1]);
      continue;
    }
    if (money.length === 0) continue;

    const balance = toNum(money[money.length - 1]);
    if (balance === null) continue;

    let amount: number;
    let isDeposit: boolean;
    if (prevBalance !== null) {
      const delta = balance - prevBalance;
      amount = Math.round(Math.abs(delta) * 100) / 100; // exact to the paisa
      isDeposit = delta > 0;
    } else if (money.length >= 2) {
      // No opening balance yet: fall back to the printed amount.
      amount = toNum(money[money.length - 2]) ?? 0;
      isDeposit = false;
    } else {
      prevBalance = balance;
      continue;
    }
    prevBalance = balance;
    if (amount <= 0) continue;

    // Particulars: the block without the money cells, the MODE column and the date noise.
    let particulars = block;
    for (const mm of money) particulars = particulars.split(mm).join(' ');
    particulars = particulars.replace(MODE_B, ' ').replace(/\s+/g, ' ').trim();

    const amt = amount.toFixed(2);
    rows.push({
      date,
      remarks: particulars,
      withdrawal: isDeposit ? '' : amt,
      deposit: isDeposit ? amt : '',
      balance: balance.toFixed(2),
    });
  }
  return rows;
}

/**
 * Remarks are the wrapped lines after anchor i, up to the next anchor. The line
 * just before the next anchor is that transaction's payee, so it is left out.
 */
function collectRemarks(lines: string[], i: number, k: number, anchors: number[]): string {
  const end = k + 1 < anchors.length ? anchors[k + 1] : lines.length;
  const stop = k + 1 < anchors.length ? end - 1 : end;

  const parts: string[] = [];
  for (let j = i + 1; j < stop; j++) {
    const t = lines[j].trim();
    // Remark lines are contiguous. The first blank line after them ends the block,
    // so page footers and legends stay out of the last row.
    if (t === '') {
      if (parts.length > 0) break;
      continue;
    }
    if (NOISE.test(t) || /^\d{1,3}$/.test(t)) continue;
    parts.push(t);
  }
  return parts.join(' ');
}

/** Extracts the rows and parses each into a ParsedTransaction. */
export function parseIciciStatement(layoutText: string): ParsedTransaction[] {
  const out: ParsedTransaction[] = [];
  for (const r of extractIciciRows(layoutText)) {
    const tx = parseIciciStatementRow(r);
    if (tx) out.push(tx);
  }
  return out;
}
