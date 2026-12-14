/**
 * Loans and EMIs. Ported from the Flutter loans view model and the loan
 * detail screen. Amounts are integer paise.
 */
import { startOfDay } from './dates';

export type LoanType = 'home' | 'personal' | 'vehicle' | 'education' | 'credit_card';

export const LOAN_TYPE_LABEL: Record<LoanType, string> = {
  home: 'Home loan',
  personal: 'Personal loan',
  vehicle: 'Vehicle loan',
  education: 'Education loan',
  credit_card: 'Credit card',
};

export interface Loan {
  id: string;
  name: string;
  type: LoanType;
  principalPaise: number;
  /** What is still owed, as tracked or as last reconciled. */
  outstandingPaise: number;
  emiPaise: number;
  /** Annual rate in percent, for example 8.5. */
  interestRate: number;
  tenureMonths: number;
  remainingMonths: number;
  startDate: Date;
  nextDueDate: Date;
  isActive: boolean;
  /** When the balance was last checked against the lender's statement. */
  monthlyReconciledAt: Date | null;
}

/** Share of the principal already paid off, 0 to 1. */
export function loanProgress(loan: Pick<Loan, 'principalPaise' | 'outstandingPaise'>): number {
  if (loan.principalPaise <= 0) return 0;
  return Math.min(Math.max(1 - loan.outstandingPaise / loan.principalPaise, 0), 1);
}

/** Interest still to pay if the remaining EMIs run to the end of the loan. Never negative. */
export function interestLeftPaise(loan: Pick<Loan, 'emiPaise' | 'remainingMonths' | 'outstandingPaise'>): number {
  return Math.max(loan.emiPaise * loan.remainingMonths - loan.outstandingPaise, 0);
}

export function reconciledThisMonth(loan: Pick<Loan, 'monthlyReconciledAt'>, now: Date): boolean {
  const at = loan.monthlyReconciledAt;
  return at !== null && at.getFullYear() === now.getFullYear() && at.getMonth() === now.getMonth();
}

export interface ReconcileResult {
  outstandingPaise: number;
  monthlyReconciledAt: Date;
  /** Statement minus the tracked balance. Zero when they match. */
  adjustmentPaise: number;
}

/** The statement balance becomes the outstanding amount. Any difference is an adjustment. */
export function reconcileLoan(loan: Pick<Loan, 'outstandingPaise'>, statementPaise: number, now: Date): ReconcileResult {
  return {
    outstandingPaise: statementPaise,
    monthlyReconciledAt: now,
    adjustmentPaise: statementPaise - loan.outstandingPaise,
  };
}

/** Open loans first, then closed ones; each group by next due date. */
export function sortLoans(loans: readonly Loan[]): Loan[] {
  return [...loans].sort((a, b) => {
    if (a.isActive !== b.isActive) return a.isActive ? -1 : 1;
    return startOfDay(a.nextDueDate).getTime() - startOfDay(b.nextDueDate).getTime();
  });
}

/** Total of EMIs still due each month across open loans. */
export function monthlyEmiTotal(loans: readonly Loan[]): number {
  return loans.reduce((sum, l) => (l.isActive ? sum + l.emiPaise : sum), 0);
}
