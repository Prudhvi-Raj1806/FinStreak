import { BASE_LOCK_MS, FREE_ATTEMPTS, MAX_LOCK_MS, NO_ATTEMPTS, afterFailure, lockDurationMs, retryInMs } from '../pin-lockout';

describe('PIN lockout', () => {
  it('allows the free tries without a lock', () => {
    for (let i = 0; i < FREE_ATTEMPTS - 1; i++) {
      expect(lockDurationMs(i)).toBe(0);
    }
  });

  it('locks for 30 seconds after the free tries, then doubles', () => {
    expect(lockDurationMs(FREE_ATTEMPTS)).toBe(BASE_LOCK_MS);
    expect(lockDurationMs(FREE_ATTEMPTS + 1)).toBe(BASE_LOCK_MS * 2);
    expect(lockDurationMs(FREE_ATTEMPTS + 2)).toBe(BASE_LOCK_MS * 4);
  });

  it('never locks for more than a day', () => {
    expect(lockDurationMs(100)).toBe(MAX_LOCK_MS);
  });

  it('records a failure and reports the time left', () => {
    let state = NO_ATTEMPTS;
    const now = 1_000_000;
    for (let i = 0; i < FREE_ATTEMPTS; i++) state = afterFailure(state, now);
    expect(state.failures).toBe(FREE_ATTEMPTS);
    expect(retryInMs(state, now)).toBe(BASE_LOCK_MS);
    expect(retryInMs(state, now + BASE_LOCK_MS)).toBe(0);
  });

  it('reports no wait when not locked', () => {
    expect(retryInMs(NO_ATTEMPTS, 0)).toBe(0);
  });
});
