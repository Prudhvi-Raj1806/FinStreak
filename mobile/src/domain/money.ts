/**
 * Money is stored as integer paise (1/100 rupee) everywhere in the app.
 * Never use floating point for stored amounts.
 */

/** Formats paise as rupees with Indian digit grouping: 1234567 → ₹12,345.67 */
export function formatRupees(paise: number, withSign = false): string {
  const negative = paise < 0;
  const abs = Math.abs(paise);
  const rupees = Math.floor(abs / 100);
  const cents = String(abs % 100).padStart(2, '0');
  const sign = negative ? '-' : withSign && paise > 0 ? '+' : '';
  return `${sign}₹${groupIndian(String(rupees))}.${cents}`;
}

/** Formats paise as whole rupees, rounded, with Indian digit grouping: 1234567 → ₹12,346 */
export function wholeRupees(paise: number): string {
  const rupees = Math.round(Math.abs(paise) / 100);
  return `${paise < 0 && rupees > 0 ? '-' : ''}₹${groupIndian(String(rupees))}`;
}

/** Groups the digits of a whole number Indian-style: 1234567 → 12,34,567. */
export function groupIndian(digits: string): string {
  if (digits.length <= 3) return digits;
  const last3 = digits.slice(-3);
  let rest = digits.slice(0, -3);
  const parts: string[] = [];
  while (rest.length > 2) {
    parts.unshift(rest.slice(-2));
    rest = rest.slice(0, -2);
  }
  if (rest.length > 0) parts.unshift(rest);
  return `${parts.join(',')},${last3}`;
}

/**
 * Parses user input such as "1,250.5" into paise. Returns null when the text is
 * not a positive amount with at most two decimal places.
 */
export function parseRupeesToPaise(text: string): number | null {
  const cleaned = text.replace(/,/g, '').replace(/₹/g, '').trim();
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(cleaned);
  if (!match) return null;
  const rupees = Number(match[1]);
  const cents = Number((match[2] ?? '').padEnd(2, '0'));
  const paise = rupees * 100 + cents;
  return paise > 0 ? paise : null;
}

/**
 * Like parseRupeesToPaise, but allows zero and a leading minus. Used for a bank
 * balance, which can be negative (an overdraft).
 */
/** Like parseRupeesToPaise, but an empty field or a zero is 0 rather than an error: a balance may be nothing. */
export function parseOptionalRupeesToPaise(text: string): number | null {
  const t = text.trim();
  if (t === '' || /^0+(\.0{1,2})?$/.test(t)) return 0;
  return parseRupeesToPaise(t);
}

export function parseSignedRupeesToPaise(text: string): number | null {
  const cleaned = text.replace(/,/g, '').replace(/₹/g, '').trim();
  const match = /^(-?)(\d+)(?:\.(\d{1,2}))?$/.exec(cleaned);
  if (!match) return null;
  const magnitude = Number(match[2]) * 100 + Number((match[3] ?? '').padEnd(2, '0'));
  return match[1] ? -magnitude : magnitude;
}

/** Converts a stored decimal amount (as in the old Flutter data) to paise. */
export function toPaise(rupees: number): number {
  return Math.round(rupees * 100);
}
