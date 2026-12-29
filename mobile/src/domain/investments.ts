import { addMonthsClamped } from './dates';

export type HoldingType = 'stock' | 'mutual_fund' | 'fixed_deposit' | 'ppf' | 'gold' | 'crypto' | 'other';
export type SipFrequency = 'weekly' | 'monthly' | 'quarterly';

export interface Holding {
  id: string;
  type: HoldingType;
  investedPaise: number;
  currentPaise: number;
}

export interface Sip {
  id: string;
  amountPaise: number;
  frequency: SipFrequency;
  nextDate: Date;
  active: boolean;
}

export interface PortfolioSummary {
  investedPaise: number;
  currentPaise: number;
  gainPaise: number;
  gainPercent: number;
}

export function summarize(holdings: Holding[]): PortfolioSummary {
  let invested = 0;
  let current = 0;
  for (const h of holdings) {
    invested += h.investedPaise;
    current += h.currentPaise;
  }
  const gain = current - invested;
  return {
    investedPaise: invested,
    currentPaise: current,
    gainPaise: gain,
    gainPercent: invested === 0 ? 0 : (gain * 100) / invested,
  };
}

export interface AllocationSlice {
  type: HoldingType;
  paise: number;
  fraction: number;
}

/** Current value by holding type, largest first; empty types are left out. */
export function allocationOf(holdings: Holding[]): AllocationSlice[] {
  const totals = new Map<HoldingType, number>();
  for (const h of holdings) totals.set(h.type, (totals.get(h.type) ?? 0) + h.currentPaise);
  const grand = [...totals.values()].reduce((s, v) => s + v, 0);
  return [...totals.entries()]
    .filter(([, paise]) => paise > 0)
    .map(([type, paise]) => ({ type, paise, fraction: grand === 0 ? 0 : paise / grand }))
    .sort((a, b) => b.paise - a.paise);
}

export function monthlyEquivalent(amountPaise: number, frequency: SipFrequency): number {
  if (frequency === 'weekly') return Math.round((amountPaise * 52) / 12);
  if (frequency === 'quarterly') return Math.round(amountPaise / 3);
  return amountPaise;
}

export function monthlySipTotal(sips: Sip[]): number {
  return sips.reduce(
    (sum, s) => (s.active ? sum + monthlyEquivalent(s.amountPaise, s.frequency) : sum),
    0,
  );
}

export function advanceSipDate(date: Date, frequency: SipFrequency): Date {
  if (frequency === 'weekly') {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate() + 7, date.getHours(), date.getMinutes());
  }
  return addMonthsClamped(date, frequency === 'quarterly' ? 3 : 1);
}

/** A holding as the app stores it, with the name the user gave it. */
export interface StoredHolding extends Holding {
  name: string;
}

/** A SIP as the app stores it, with the name the user gave it. */
export interface StoredSip extends Sip {
  name: string;
}

export const HOLDING_TYPE_LABEL: Record<HoldingType, string> = {
  stock: 'Stock',
  mutual_fund: 'Mutual fund',
  fixed_deposit: 'Fixed deposit',
  ppf: 'PPF',
  gold: 'Gold',
  crypto: 'Crypto',
  other: 'Other',
};

export const HOLDING_TYPES: HoldingType[] = ['stock', 'mutual_fund', 'fixed_deposit', 'ppf', 'gold', 'crypto', 'other'];
