import { signedPaise, type Txn } from '@/domain/activity';
import { startOfDay } from '@/domain/dates';

/** A reconcile matches when the balance you enter is within this many paise of the expected one (₹5). */
export const RECONCILE_TOLERANCE_PAISE = 500;

/** Lifetime goal for reconciled days, as in the Flutter app. FinScore always measures against this one. */
export const STREAK_GOAL_DAYS = 250;

/** The targets a user can choose for their own progress bar: the three reward milestones. */
export const STREAK_TARGETS = [50, 100, STREAK_GOAL_DAYS] as const;

/** The saved target, or the usual 250 days when none was chosen. */
export function parseStreakTarget(text: string | null): number {
  return STREAK_TARGETS.find((t) => String(t) === text) ?? STREAK_GOAL_DAYS;
}

export interface StreakState {
  currentStreak: number;
  longestStreak: number;
  totalDays: number;
  /** Local calendar days (YYYY-MM-DD) with a successful reconcile. */
  history: string[];
  /** Time of the last successful reconcile, or null if never reconciled. */
  lastReconciled: string | null;
  /** The month (YYYY-MM) in which the monthly streak recovery was last used, or null. */
  recoveryMonth: string | null;
}

export const EMPTY_STREAK: StreakState = {
  currentStreak: 0,
  longestStreak: 0,
  totalDays: 0,
  history: [],
  lastReconciled: null,
  recoveryMonth: null,
};

/** Calendar-day gap between two dates, ignoring the time of day. */
export function dayGap(from: Date, to: Date): number {
  const a = startOfDay(from).getTime();
  const b = startOfDay(to).getTime();
  return Math.round((b - a) / 86_400_000);
}

/**
 * Streak length after a successful reconcile on a day not yet in the history.
 * A missed day or more cuts the streak by 20%, but never below 1, so the
 * reconcile that restarts a lapsed streak still counts.
 */
export function nextStreakAfterReconcile(current: number, gapDays: number | null): number {
  if (gapDays === null) return 1;
  if (gapDays === 1) return current + 1;
  if (gapDays > 1) {
    const decayed = Math.round(current * 0.8);
    return decayed < 1 ? 1 : decayed;
  }
  return current;
}

/** The streak has lapsed: reconciled before, not today, and more than one day has passed. */
export function isStreakBroken(state: StreakState, now: Date): boolean {
  if (!state.lastReconciled) return false;
  const last = new Date(state.lastReconciled);
  if (dayGap(last, now) === 0) return false;
  return dayGap(last, now) > 1;
}

/** The streak as it should be shown today: a lapsed streak reads as 0 until the next reconcile. */
export function effectiveStreak(state: StreakState, now: Date): number {
  return isStreakBroken(state, now) ? 0 : state.currentStreak;
}

export function hasReconciledToday(state: StreakState, now: Date): boolean {
  if (!state.lastReconciled) return false;
  return dayGap(new Date(state.lastReconciled), now) === 0;
}

export interface ReconcileSummary {
  /** Account opening balances plus every transaction before today, in paise. */
  openingPaise: number;
  incomePaise: number;
  expensePaise: number;
  /** Opening + today's income − today's expense: the balance the bank should show. */
  expectedPaise: number;
}

/**
 * Today's expected closing balance, the same method as the Flutter app:
 * opening (account opening balances plus every earlier transaction) plus today's
 * income minus today's expense. Future-dated transactions are ignored.
 */
export function reconcileSummary(
  accounts: readonly { openingPaise: number }[],
  txns: readonly Txn[],
  now: Date,
): ReconcileSummary {
  const today = startOfDay(now).getTime();
  let opening = accounts.reduce((sum, a) => sum + a.openingPaise, 0);
  let income = 0;
  let expense = 0;

  for (const t of txns) {
    const day = startOfDay(t.occurredOn).getTime();
    if (day < today) {
      // Transfers move money between accounts, so they count in the opening balance.
      opening += signedPaise(t);
    } else if (day === today) {
      // Today's transfers net to zero across the accounts, so they are left out.
      if (t.type === 'income') income += t.amountPaise;
      else if (t.type === 'expense') expense += t.amountPaise;
    }
  }

  return {
    openingPaise: opening,
    incomePaise: income,
    expensePaise: expense,
    expectedPaise: opening + income - expense,
  };
}

export type ReconcileOutcome =
  | { matched: true; state: StreakState }
  | { matched: false; differencePaise: number };

/**
 * Checks the balance the user entered against the expected one. On a match the
 * streak advances, once per calendar day. On a mismatch nothing is saved.
 */
export function reconcile(state: StreakState, actualPaise: number, expectedPaise: number, now: Date): ReconcileOutcome {
  const difference = Math.abs(expectedPaise - actualPaise);
  if (difference > RECONCILE_TOLERANCE_PAISE) {
    return { matched: false, differencePaise: expectedPaise - actualPaise };
  }

  const day = formatDay(now);
  if (state.history.includes(day)) {
    return { matched: true, state: { ...state, lastReconciled: now.toISOString() } };
  }

  const base = isStreakBroken(state, now) ? 0 : state.currentStreak;
  const gap = state.lastReconciled ? dayGap(new Date(state.lastReconciled), now) : null;
  const current = nextStreakAfterReconcile(base, gap);

  return {
    matched: true,
    state: {
      currentStreak: current,
      longestStreak: Math.max(state.longestStreak, current),
      totalDays: state.totalDays + 1,
      history: [...state.history, day],
      lastReconciled: now.toISOString(),
      recoveryMonth: state.recoveryMonth,
    },
  };
}

/** The month key (YYYY-MM) for a date, as the streak recovery records it. */
export function monthKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

/**
 * Whether the streak can be recovered now: it has lapsed, by any number of days as
 * in the Flutter app, and the monthly recovery has not been used this month.
 * Premium is checked by the caller.
 */
export function recoveryAvailable(state: StreakState, now: Date): boolean {
  if (!isStreakBroken(state, now)) return false;
  return state.recoveryMonth !== monthKey(now);
}

/**
 * The streak after using the monthly recovery: the missed days are counted as
 * covered, so the streak continues. Only call this when recoveryAvailable is true.
 */
export function applyRecovery(state: StreakState, now: Date): StreakState {
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 12, 0, 0);
  return { ...state, lastReconciled: yesterday.toISOString(), recoveryMonth: monthKey(now) };
}

/**
 * A lapsed streak with no recovery to use starts again from zero, as the Flutter
 * app resets it. Returns the state unchanged when the streak is not lapsed.
 */
export function resetIfLapsed(state: StreakState, now: Date): StreakState {
  if (!isStreakBroken(state, now)) return state;
  return { ...state, currentStreak: 0 };
}

/** Formats a date as YYYY-MM-DD in local time. */
export function formatDay(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Share of the days so far this month that were reconciled, as a whole percentage. */
export function monthConsistency(state: StreakState, now: Date): number {
  const prefix = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-`;
  const logged = state.history.filter((d) => d.startsWith(prefix)).length;
  return now.getDate() > 0 ? Math.round((logged / now.getDate()) * 100) : 0;
}
