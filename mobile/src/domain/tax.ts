import { buildReport, type Report, type ReportRange, type SpendRow } from './reports';
import type { SpendLine } from './spend';

/**
 * Tax summary from the user's own records. It is not a return, it does not file
 * anything, and it is not tax advice. An Indian financial year runs from 1 April
 * to 31 March and is named for the year it starts in.
 */

/** The financial year that `now` falls in, named for its first calendar year. */
export function financialYearStart(now: Date): number {
  return now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1;
}

/** 1 April of `startYear` up to, but not including, 1 April of the next year. */
export function financialYearRange(startYear: number): ReportRange {
  return { start: new Date(startYear, 3, 1), end: new Date(startYear + 1, 3, 1) };
}

/** "FY 2026-27" for the year that starts in 2026. */
export function financialYearLabel(startYear: number): string {
  return `FY ${startYear}-${String((startYear + 1) % 100).padStart(2, '0')}`;
}

/** The current financial year first, then the years before it. */
export function recentFinancialYears(now: Date, count = 3): number[] {
  const current = financialYearStart(now);
  return Array.from({ length: count }, (_, i) => current - i);
}

/**
 * Expense categories a user may want to check against deduction rules, such as
 * insurance premiums, medical costs and education fees. Which of them qualify
 * depends on the person and the rules, so the screen only totals them.
 */
export const TAX_RELATED_CATEGORIES: readonly string[] = ['Insurance', 'Health', 'Education'];

export interface TaxSummary {
  report: Report;
  taxRelated: SpendLine[];
  taxRelatedPaise: number;
}

/** Income, spending and the tax-related categories for one financial year. */
export function taxSummary(rows: SpendRow[], startYear: number): TaxSummary {
  const report = buildReport(rows, financialYearRange(startYear));
  const taxRelated = report.categories.filter((c) => TAX_RELATED_CATEGORIES.includes(c.label));
  return {
    report,
    taxRelated,
    taxRelatedPaise: taxRelated.reduce((sum, c) => sum + c.paise, 0),
  };
}
