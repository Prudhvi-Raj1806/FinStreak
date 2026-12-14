import { interestLeftPaise, loanProgress, monthlyEmiTotal, reconcileLoan, reconciledThisMonth, sortLoans, type Loan } from '../loans';

const base: Loan = {
  id: 'l1',
  name: 'Car loan',
  type: 'vehicle',
  principalPaise: 100000000,
  outstandingPaise: 80000000,
  emiPaise: 2500000,
  interestRate: 8.5,
  tenureMonths: 48,
  remainingMonths: 40,
  startDate: new Date(2025, 0, 5),
  nextDueDate: new Date(2026, 11, 5),
  isActive: true,
  monthlyReconciledAt: null,
};

describe('loan maths', () => {
  it('shows how much of the principal is paid off', () => {
    expect(loanProgress(base)).toBeCloseTo(0.2);
  });

  it('returns zero progress for a zero principal and never goes past 1', () => {
    expect(loanProgress({ principalPaise: 0, outstandingPaise: 0 })).toBe(0);
    expect(loanProgress({ principalPaise: 100, outstandingPaise: -50 })).toBe(1);
  });

  it('works out interest still to pay from the remaining EMIs', () => {
    // EMI ₹25,000 × 40 months = ₹10,00,000 still to pay, less ₹8,00,000 owed = ₹2,00,000 of interest.
    expect(interestLeftPaise(base)).toBe(20000000);
  });

  it('never reports negative interest', () => {
    expect(interestLeftPaise({ emiPaise: 100, remainingMonths: 1, outstandingPaise: 5000 })).toBe(0);
  });

  it('totals the EMIs of open loans only', () => {
    expect(monthlyEmiTotal([base, { ...base, id: 'l2', isActive: false }])).toBe(2500000);
  });
});

describe('reconciliation', () => {
  it('counts a loan as reconciled only in the current calendar month', () => {
    const now = new Date(2026, 11, 14);
    expect(reconciledThisMonth({ monthlyReconciledAt: new Date(2026, 11, 2) }, now)).toBe(true);
    expect(reconciledThisMonth({ monthlyReconciledAt: new Date(2026, 10, 30) }, now)).toBe(false);
    expect(reconciledThisMonth({ monthlyReconciledAt: null }, now)).toBe(false);
  });

  it('takes the statement balance as the new outstanding amount and reports the adjustment', () => {
    const now = new Date(2026, 11, 14);
    const r = reconcileLoan(base, 79500000, now);
    expect(r.outstandingPaise).toBe(79500000);
    expect(r.adjustmentPaise).toBe(-500000);
    expect(r.monthlyReconciledAt).toBe(now);
  });

  it('reports no adjustment when the statement matches', () => {
    expect(reconcileLoan(base, 80000000, new Date()).adjustmentPaise).toBe(0);
  });
});

describe('sortLoans', () => {
  it('puts open loans before closed ones, each by next due date', () => {
    const closed = { ...base, id: 'c', isActive: false, nextDueDate: new Date(2026, 0, 1) };
    const soon = { ...base, id: 's', nextDueDate: new Date(2026, 11, 20) };
    const later = { ...base, id: 'd', nextDueDate: new Date(2027, 1, 1) };
    expect(sortLoans([closed, later, soon]).map((l) => l.id)).toEqual(['s', 'd', 'c']);
  });
});
