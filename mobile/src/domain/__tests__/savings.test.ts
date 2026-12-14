import { CashEntry, monthSummary, noSpendStats, pendingSweeps, roundUpAmount, SavingsRule } from '../savings';

const now = new Date(2026, 11, 12, 9, 30);
const expense = (id: string, date: Date, paise: number): CashEntry =>
  ({ id, date, amountPaise: paise, isExpense: true, isIncome: false });
const income = (id: string, date: Date, paise: number): CashEntry =>
  ({ id, date, amountPaise: paise, isExpense: false, isIncome: true });

describe('roundUpAmount', () => {
  it('tops up to the next step', () => {
    expect(roundUpAmount(123400, 1000)).toBe(600);
    expect(roundUpAmount(4500, 5000)).toBe(500);
  });
  it('exact multiples and bad input give nothing', () => {
    expect(roundUpAmount(120000, 1000)).toBe(0);
    expect(roundUpAmount(0, 1000)).toBe(0);
  });
});

describe('pendingSweeps', () => {
  const roundUp: SavingsRule = { id: 'r1', type: 'round_up', amountPaise: 1000, goalId: 'g7', active: true, createdAt: new Date(2026, 11, 1) };
  it('saves the round-up of each expense since the rule started', () => {
    const sweeps = pendingSweeps(
      [roundUp],
      [
        expense('a', new Date(2026, 11, 5), 123400),
        expense('b', new Date(2026, 10, 30), 123400),
        expense('c', new Date(2026, 11, 20), 123400),
        income('d', new Date(2026, 11, 6), 999900),
      ],
      new Set(),
      now,
    );
    expect(sweeps.map((s) => s.key)).toEqual(['ru_r1_a']);
    expect(sweeps[0].amountPaise).toBe(600);
  });
  it('skips round-ups already recorded and paused rules', () => {
    expect(pendingSweeps([roundUp], [expense('a', new Date(2026, 11, 5), 123400)], new Set(['ru_r1_a']), now)).toEqual([]);
    expect(pendingSweeps([{ ...roundUp, active: false }], [expense('a', new Date(2026, 11, 5), 123400)], new Set(), now)).toEqual([]);
  });
  it('pay-day saves once per month from the start month, on or after the start', () => {
    const payDay: SavingsRule = { id: 'r2', type: 'pay_day', amountPaise: 500000, dayOfMonth: 5, active: true, createdAt: new Date(2026, 9, 20) };
    expect(pendingSweeps([payDay], [], new Set(), now).map((s) => s.key)).toEqual(['pd_r2_2026-11', 'pd_r2_2026-12']);
    expect(pendingSweeps([payDay], [], new Set(['pd_r2_2026-11']), now).map((s) => s.key)).toEqual(['pd_r2_2026-12']);
  });
});

describe('monthSummary and noSpendStats', () => {
  it('adds up this month only and works out the savings rate', () => {
    const m = monthSummary([income('i', new Date(2026, 11, 1), 5000000), expense('e', new Date(2026, 11, 3), 1500000), expense('old', new Date(2026, 10, 28), 9999900)], now);
    expect(m.netPaise).toBe(3500000);
    expect(m.savingsRate).toBeCloseTo(70, 9);
  });
  it('no income means no savings rate', () => {
    expect(monthSummary([], now).savingsRate).toBeNull();
  });
  it('counts no-spend days and the streak ending today', () => {
    const s = noSpendStats([expense('e1', new Date(2026, 11, 3), 10000), expense('e2', new Date(2026, 11, 10), 10000), income('i', new Date(2026, 11, 11), 100000)], now);
    expect(s.daysSoFar).toBe(12);
    expect(s.noSpendDays).toBe(10);
    expect(s.currentStreak).toBe(2);
  });
  it('spending today ends the streak', () => {
    expect(noSpendStats([expense('e', new Date(2026, 11, 12, 8), 10000)], now).currentStreak).toBe(0);
  });
});
