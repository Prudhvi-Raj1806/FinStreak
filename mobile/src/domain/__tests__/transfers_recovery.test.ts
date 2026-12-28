import { signedPaise, type Txn } from '../activity';
import { accountsState, type Account } from '../accounts';
import {
  EMPTY_STREAK,
  monthKey,
  recoveryAvailable,
  reconcileSummary,
  resetIfLapsed,
  applyRecovery,
  isStreakBroken,
  effectiveStreak,
  type StreakState,
} from '../streak';

const NOON = (y: number, m: number, d: number) => new Date(y, m - 1, d, 12, 0, 0);

function txn(id: string, type: Txn['type'], paise: number, accountId: string | null, on: Date, ref: string | null = null): Txn {
  return { id, type, amountPaise: paise, category: 'Transfer', payee: '', accountId, occurredOn: on, transferRef: ref };
}

describe('transfers', () => {
  const bank: Account = { id: 'bank', name: 'Bank', type: 'bank', openingPaise: 100000 };
  const wallet: Account = { id: 'wallet', name: 'Wallet', type: 'cash', openingPaise: 5000 };

  it('signs transfer_in as money in and transfer_out as money out', () => {
    expect(signedPaise({ type: 'transfer_in', amountPaise: 300 })).toBe(300);
    expect(signedPaise({ type: 'transfer_out', amountPaise: 300 })).toBe(-300);
    expect(signedPaise({ type: 'income', amountPaise: 300 })).toBe(300);
    expect(signedPaise({ type: 'expense', amountPaise: 300 })).toBe(-300);
  });

  it('moves the balance between the two accounts and leaves the total unchanged', () => {
    const on = NOON(2026, 12, 10);
    const txns = [
      txn('out', 'transfer_out', 20000, 'bank', on, 'ref-1'),
      txn('in', 'transfer_in', 20000, 'wallet', on, 'ref-1'),
    ];
    const state = accountsState([bank, wallet], txns);
    const byId = Object.fromEntries(state.accounts.map((s) => [s.account.id, s.currentPaise]));
    expect(byId.bank).toBe(80000);
    expect(byId.wallet).toBe(25000);
    expect(state.totalPaise).toBe(bank.openingPaise + wallet.openingPaise);
  });

  it('does not count transfers as spending', () => {
    const state = accountsState([bank], [txn('out', 'transfer_out', 20000, 'bank', NOON(2026, 12, 10))]);
    expect(state.totalExpensePaise).toBe(0);
  });

  it('counts a transfer in the opening balance, but not as today’s income or expense', () => {
    const today = NOON(2026, 12, 14);
    const yesterday = NOON(2026, 12, 13);
    const summary = reconcileSummary(
      [bank, wallet],
      [
        txn('a', 'transfer_out', 1000, 'bank', yesterday, 'r'),
        txn('b', 'transfer_in', 1000, 'wallet', yesterday, 'r'),
        txn('c', 'transfer_out', 500, 'bank', today, 'r2'),
        txn('d', 'transfer_in', 500, 'wallet', today, 'r2'),
      ],
      today,
    );
    expect(summary.incomePaise).toBe(0);
    expect(summary.expensePaise).toBe(0);
    expect(summary.openingPaise).toBe(bank.openingPaise + wallet.openingPaise);
  });
});

describe('streak recovery', () => {
  const lapsedBy = (missedDays: number, now: Date): StreakState => ({
    ...EMPTY_STREAK,
    currentStreak: 10,
    longestStreak: 10,
    totalDays: 10,
    history: ['2026-12-01'],
    lastReconciled: new Date(now.getFullYear(), now.getMonth(), now.getDate() - missedDays, 12).toISOString(),
  });

  it('is available once for exactly one missed day, then not again that month', () => {
    const now = NOON(2026, 12, 14);
    const state = lapsedBy(2, now);
    expect(recoveryAvailable(state, now)).toBe(true);
    const used = applyRecovery(state, now);
    expect(used.recoveryMonth).toBe(monthKey(now));
    expect(recoveryAvailable(used, now)).toBe(false);
  });

  it('is not available for a lapse longer than one missed day', () => {
    const now = NOON(2026, 12, 14);
    expect(recoveryAvailable(lapsedBy(3, now), now)).toBe(false);
  });

  it('keeps the streak going after recovery', () => {
    const now = NOON(2026, 12, 14);
    const state = lapsedBy(2, now);
    expect(isStreakBroken(state, now)).toBe(true);
    const used = applyRecovery(state, now);
    expect(isStreakBroken(used, now)).toBe(false);
    expect(effectiveStreak(used, now)).toBe(10);
  });

  it('resets a lapsed streak to zero, and leaves an intact one alone', () => {
    const now = NOON(2026, 12, 14);
    const lapsed = lapsedBy(3, now);
    expect(resetIfLapsed(lapsed, now).currentStreak).toBe(0);
    const intact = lapsedBy(1, now);
    expect(resetIfLapsed(intact, now)).toBe(intact);
  });
});
