/**
 * Fixed-window rate limit, as a pure function so it can be tested without a
 * database. The Firestore wrapper in rate-limit.ts stores the state.
 */
export type WindowState = { count: number; windowStart: number };

export type Decision = { allowed: boolean; next: WindowState };

export function decide(state: WindowState | null, now: number, limit: number, windowMs: number): Decision {
  const fresh = !state || now - state.windowStart >= windowMs;
  const current: WindowState = fresh ? { count: 0, windowStart: now } : state;
  if (current.count >= limit) {
    return { allowed: false, next: current };
  }
  return { allowed: true, next: { count: current.count + 1, windowStart: current.windowStart } };
}

/** The client address as Caddy saw it: the last entry, which Caddy appends itself. */
export function clientIp(forwardedFor: string | null): string {
  const parts = (forwardedFor ?? "").split(",").map((p) => p.trim()).filter(Boolean);
  return parts.length ? parts[parts.length - 1] : "unknown";
}
