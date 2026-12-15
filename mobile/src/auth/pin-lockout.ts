/** Wrong PIN tries before the lock starts to back off. */
export const FREE_ATTEMPTS = 5;
/** The first lock after the free tries. Each further wrong try doubles it. */
export const BASE_LOCK_MS = 30_000;
/** No lock is longer than a day. */
export const MAX_LOCK_MS = 24 * 60 * 60_000;

export interface AttemptState {
  /** Wrong tries since the last correct PIN. */
  failures: number;
  /** Epoch milliseconds until which PIN checks are refused, or null. */
  lockedUntil: number | null;
}

export const NO_ATTEMPTS: AttemptState = { failures: 0, lockedUntil: null };

/** How long the lock lasts after the given number of wrong tries. Zero within the free tries. */
export function lockDurationMs(failures: number): number {
  if (failures < FREE_ATTEMPTS) return 0;
  const doubled = BASE_LOCK_MS * 2 ** (failures - FREE_ATTEMPTS);
  return Math.min(doubled, MAX_LOCK_MS);
}

/** Milliseconds left before PIN checks are allowed again. Zero when not locked. */
export function retryInMs(state: AttemptState, now: number): number {
  if (state.lockedUntil === null) return 0;
  return Math.max(0, state.lockedUntil - now);
}

/** The state after one wrong try. */
export function afterFailure(state: AttemptState, now: number): AttemptState {
  const failures = state.failures + 1;
  const duration = lockDurationMs(failures);
  return { failures, lockedUntil: duration > 0 ? now + duration : null };
}
