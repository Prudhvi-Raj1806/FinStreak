import { formatRupees, parseRupeesToPaise, parseSignedRupeesToPaise } from '../money';

describe('formatRupees', () => {
  it('uses Indian digit grouping', () => {
    expect(formatRupees(0)).toBe('₹0.00');
    expect(formatRupees(1234567)).toBe('₹12,345.67');
    expect(formatRupees(100000000)).toBe('₹10,00,000.00');
  });
  it('shows negatives and an optional plus sign', () => {
    expect(formatRupees(-5000)).toBe('-₹50.00');
    expect(formatRupees(5000, true)).toBe('+₹50.00');
  });
});

describe('parseRupeesToPaise', () => {
  it('accepts commas, a rupee sign and up to two decimals', () => {
    expect(parseRupeesToPaise('1,250.5')).toBe(125050);
    expect(parseRupeesToPaise('₹ 40')).toBe(4000);
    expect(parseRupeesToPaise('0.75')).toBe(75);
  });
  it('rejects zero, garbage and more than two decimals', () => {
    expect(parseRupeesToPaise('0')).toBeNull();
    expect(parseRupeesToPaise('abc')).toBeNull();
    expect(parseRupeesToPaise('10.555')).toBeNull();
    expect(parseRupeesToPaise('')).toBeNull();
  });
});

describe('parseSignedRupeesToPaise', () => {
  it('accepts zero, positive and negative balances', () => {
    expect(parseSignedRupeesToPaise('0')).toBe(0);
    expect(parseSignedRupeesToPaise('1,250.5')).toBe(125050);
    expect(parseSignedRupeesToPaise('-250')).toBe(-25000);
    expect(parseSignedRupeesToPaise('₹-12.05')).toBe(-1205);
  });

  it('rejects text that is not an amount', () => {
    expect(parseSignedRupeesToPaise('')).toBeNull();
    expect(parseSignedRupeesToPaise('12.345')).toBeNull();
    expect(parseSignedRupeesToPaise('abc')).toBeNull();
  });
});
