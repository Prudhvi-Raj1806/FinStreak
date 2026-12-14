import { goalProgress, type Contribution, type Goal } from '../goals';

const goal: Goal = { id: 'g1', name: 'Goa trip', targetPaise: 2500000, targetDate: null };

const add = (id: string, goalId: string, amountPaise: number): Contribution => ({
  id,
  goalId,
  amountPaise,
  date: new Date(2026, 5, 1),
});

describe('goalProgress', () => {
  it('starts at zero with no contributions', () => {
    expect(goalProgress(goal, [])).toEqual({
      savedPaise: 0,
      percentage: 0,
      remainingPaise: 2500000,
      milestone: null,
    });
  });

  it('adds up contributions for this goal only', () => {
    const p = goalProgress(goal, [add('1', 'g1', 500000), add('2', 'g1', 250000), add('3', 'other', 999999)]);
    expect(p.savedPaise).toBe(750000);
    expect(p.percentage).toBeCloseTo(30);
    expect(p.remainingPaise).toBe(1750000);
    expect(p.milestone).toBe('Silver');
  });

  it('reaches each milestone at its threshold', () => {
    const at = (percent: number) => goalProgress(goal, [add('x', 'g1', (2500000 * percent) / 100)]).milestone;
    expect(at(9.99)).toBeNull();
    expect(at(10)).toBe('Bronze');
    expect(at(20)).toBe('Silver');
    expect(at(50)).toBe('Gold');
    expect(at(90)).toBe('Diamond');
    expect(at(100)).toBe('Trophy');
  });

  it('caps the percentage at 100 and never reports negative remaining money', () => {
    const p = goalProgress(goal, [add('1', 'g1', 3000000)]);
    expect(p.percentage).toBe(100);
    expect(p.remainingPaise).toBe(0);
    expect(p.savedPaise).toBe(3000000);
  });
});
