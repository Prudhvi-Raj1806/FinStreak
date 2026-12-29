import type { Txn } from './activity';
import { formatIsoDate, parseIsoDate, startOfDay } from './dates';

/**
 * Savings challenges, from the old app's Money Saving screen. Progress comes only
 * from what the user confirmed or recorded; nothing is counted as saved for them.
 */
export type ChallengeId = 'week52' | 'noSpend';

export interface JoinedChallenge {
  id: ChallengeId;
  /** The day it was joined, as YYYY-MM-DD. */
  startedOn: string;
  /** 52-Week Challenge only: the weeks the user said they saved for. */
  weeksSaved: number[];
}

export const WEEKS = 52;
/** Week 1 is ₹40, week 2 is ₹80, and so on, as in the old app (₹6,840 by week 18). */
export const WEEK_STEP_PAISE = 4_000;
export const NO_SPEND_TARGET = 10;
export const NO_SPEND_WINDOW = 30;

export const CHALLENGES: Record<ChallengeId, { name: string; about: string }> = {
  week52: { name: '52-Week Challenge', about: 'Save ₹40 in week 1, ₹80 in week 2, and ₹40 more each week. That is ₹55,120 in a year.' },
  noSpend: { name: 'No-Spend Days', about: `Have ${NO_SPEND_TARGET} days with no spending in the next ${NO_SPEND_WINDOW} days.` },
};

const DAY_MS = 86_400_000;

function daysSince(startedOn: string, now: Date): number {
  const start = parseIsoDate(startedOn);
  return start ? Math.max(0, Math.round((startOfDay(now).getTime() - start.getTime()) / DAY_MS)) : 0;
}

export function join(list: readonly JoinedChallenge[], id: ChallengeId, now: Date): JoinedChallenge[] {
  if (list.some((c) => c.id === id)) return [...list];
  return [...list, { id, startedOn: formatIsoDate(now), weeksSaved: [] }];
}

export function weekAmount(week: number): number {
  return week * WEEK_STEP_PAISE;
}

export interface Week52Progress {
  /** The week it is now, from 1 to 52. */
  week: number;
  savedPaise: number;
  /** The earliest week reached and not yet saved for, or null when up to date. */
  nextWeek: number | null;
  done: boolean;
}

export function week52Progress(c: JoinedChallenge, now: Date): Week52Progress {
  const week = Math.min(WEEKS, Math.floor(daysSince(c.startedOn, now) / 7) + 1);
  const saved = new Set(c.weeksSaved);
  let nextWeek: number | null = null;
  for (let w = 1; w <= week && nextWeek === null; w++) if (!saved.has(w)) nextWeek = w;
  return { week, savedPaise: [...saved].reduce((s, w) => s + weekAmount(w), 0), nextWeek, done: saved.size === WEEKS };
}

export interface NoSpendProgress {
  count: number;
  daysLeft: number;
  status: 'running' | 'done' | 'missed';
}

/** Counts finished days without an expense. Today is not counted until it is over. */
export function noSpendProgress(c: JoinedChallenge, txns: readonly Txn[], now: Date): NoSpendProgress {
  const start = parseIsoDate(c.startedOn) ?? startOfDay(now);
  const finished = Math.min(NO_SPEND_WINDOW, daysSince(c.startedOn, now));
  const spendDays = new Set(txns.filter((t) => t.type === 'expense').map((t) => formatIsoDate(t.occurredOn)));
  let count = 0;
  for (let i = 0; i < finished; i++) {
    const day = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
    if (!spendDays.has(formatIsoDate(day))) count += 1;
  }
  const daysLeft = NO_SPEND_WINDOW - finished;
  return { count, daysLeft, status: count >= NO_SPEND_TARGET ? 'done' : daysLeft === 0 ? 'missed' : 'running' };
}

/** Reads the saved list, dropping anything that is not a challenge this version knows. */
export function parseChallenges(text: string | null): JoinedChallenge[] {
  if (!text) return [];
  try {
    const list: unknown = JSON.parse(text);
    if (!Array.isArray(list)) return [];
    return list.flatMap((c: Partial<JoinedChallenge> | null) => {
      if (!c || !(c.id === 'week52' || c.id === 'noSpend') || !parseIsoDate(String(c.startedOn))) return [];
      const weeks = Array.isArray(c.weeksSaved) ? c.weeksSaved.filter((w) => Number.isInteger(w) && w >= 1 && w <= WEEKS) : [];
      return [{ id: c.id, startedOn: String(c.startedOn), weeksSaved: [...new Set(weeks)] }];
    });
  } catch {
    return [];
  }
}
