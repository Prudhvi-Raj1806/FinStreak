/**
 * Savings goals. Ported from the goals model in the Flutter app, with the
 * progress worked out from the contributions rather than stored on the goal,
 * so the two cannot drift apart.
 */

export interface Goal {
  id: string;
  name: string;
  /** Integer paise, always positive. */
  targetPaise: number;
  targetDate: Date | null;
}

export interface Contribution {
  id: string;
  goalId: string;
  /** Integer paise, always positive. */
  amountPaise: number;
  date: Date;
}

export type Milestone = 'Bronze' | 'Silver' | 'Gold' | 'Diamond' | 'Trophy';

/** Lowest percentage at which each milestone is reached, highest first. */
const MILESTONES: { name: Milestone; atPercent: number }[] = [
  { name: 'Trophy', atPercent: 100 },
  { name: 'Diamond', atPercent: 90 },
  { name: 'Gold', atPercent: 50 },
  { name: 'Silver', atPercent: 20 },
  { name: 'Bronze', atPercent: 10 },
];

export interface GoalProgress {
  savedPaise: number;
  /** 0 to 100. */
  percentage: number;
  remainingPaise: number;
  milestone: Milestone | null;
}

export function goalProgress(goal: Goal, contributions: readonly Contribution[]): GoalProgress {
  const savedPaise = contributions
    .filter((c) => c.goalId === goal.id)
    .reduce((sum, c) => sum + c.amountPaise, 0);
  const percentage = Math.min(Math.max((savedPaise / goal.targetPaise) * 100, 0), 100);
  const milestone = MILESTONES.find((m) => percentage >= m.atPercent)?.name ?? null;
  return {
    savedPaise,
    percentage,
    remainingPaise: Math.max(goal.targetPaise - savedPaise, 0),
    milestone,
  };
}
