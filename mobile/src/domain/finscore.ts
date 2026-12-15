/**
 * FinScore: a 0 to 100 financial health score. A port of the Flutter
 * FinScoreCalculator. Money is integer paise; ratios are unit-free.
 *
 * Not in the rewrite yet, so these inputs are treated as empty: budget reviews
 * (budgetReviews) and financial learning lessons. Their components score zero
 * until those features exist.
 */
import type { Txn } from '@/domain/activity';
import type { Account } from '@/domain/accounts';
import { accountsState } from '@/domain/accounts';
import type { Budget } from '@/domain/budgets';
import type { Contribution, Goal } from '@/domain/goals';
import { goalProgress } from '@/domain/goals';
import type { Loan } from '@/domain/loans';
import { effectiveStreak, type StreakState, STREAK_GOAL_DAYS } from '@/domain/streak';

export type FinScoreCategory =
  | 'incomeStability'
  | 'savingsDiscipline'
  | 'expenseDiscipline'
  | 'budgetDiscipline'
  | 'debtManagement'
  | 'emergencyFund'
  | 'investmentHabit'
  | 'finstreakConsistency'
  | 'financialGoals'
  | 'financialLearning';

export const CATEGORY_INFO: Record<FinScoreCategory, { title: string; foundation: number; performance: number }> = {
  incomeStability: { title: 'Income Stability', foundation: 4, performance: 6 },
  savingsDiscipline: { title: 'Savings Discipline', foundation: 6, performance: 9 },
  expenseDiscipline: { title: 'Expense Discipline', foundation: 6, performance: 9 },
  budgetDiscipline: { title: 'Budget Discipline', foundation: 4, performance: 6 },
  debtManagement: { title: 'Debt Management', foundation: 6, performance: 9 },
  emergencyFund: { title: 'Emergency Fund', foundation: 4, performance: 6 },
  investmentHabit: { title: 'Investment Habit', foundation: 4, performance: 6 },
  finstreakConsistency: { title: 'FinStreak Consistency', foundation: 2, performance: 8 },
  financialGoals: { title: 'Financial Goals', foundation: 2, performance: 3 },
  financialLearning: { title: 'Financial Learning', foundation: 2, performance: 8 },
};

export const CATEGORY_ORDER: FinScoreCategory[] = [
  'incomeStability',
  'savingsDiscipline',
  'expenseDiscipline',
  'budgetDiscipline',
  'debtManagement',
  'emergencyFund',
  'investmentHabit',
  'finstreakConsistency',
  'financialGoals',
  'financialLearning',
];

const PERFORMANCE_TARGET = 60;
const RAW_PERFORMANCE_TARGET = 70;

export interface FinScoreComponent {
  category: FinScoreCategory;
  title: string;
  foundation: number;
  maxPerformance: number;
  earnedPerformance: number;
  applicable: boolean;
  summary: string;
  recommendation: string;
}

export interface FinScoreResult {
  score: number;
  label: 'Excellent' | 'Good' | 'Fair' | 'Needs work';
  /** Shown as "Top N% of users". */
  topPercent: number;
  components: FinScoreComponent[];
}

export interface FinScoreInput {
  now: Date;
  txns: readonly Txn[];
  accounts: readonly Account[];
  budgets: readonly Budget[];
  goals: readonly Goal[];
  contributions: readonly Contribution[];
  loans: readonly Loan[];
  streak: StreakState;
  learning?: readonly { completed: boolean; score: number }[];
}

const WANT_CATEGORIES = new Set(['shopping', 'entertainment', 'cafe', 'travel']);
const DEBT_WORDS = ['emi', 'loan', 'credit card', 'debt'];
const INVESTMENT_WORDS = ['investment', 'mutual', 'sip', 'stock', 'ppf', 'epf', 'nps', 'gold'];
const INVESTMENT_ACCOUNT_WORDS = ['investment', 'mutual', 'stock', 'sip', 'ppf', 'nps', 'gold'];
const EMERGENCY_ACCOUNT_WORDS = ['emergency', 'rainy'];

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);
const DAY_MS = 86_400_000;

/** Dart-style rounding: halves go away from zero. */
function roundHalfAway(value: number): number {
  return value < 0 ? -Math.round(-value) : Math.round(value);
}

function pct(value: number): string {
  return `${roundHalfAway(value * 100)}%`;
}

function plural(n: number, word: string): string {
  return `${n} ${word}${n === 1 ? '' : 's'}`;
}

function component(
  category: FinScoreCategory,
  opts: { earned: number; applicable: boolean; summary: string; recommendation: string },
): FinScoreComponent {
  const info = CATEGORY_INFO[category];
  return {
    category,
    title: info.title,
    foundation: info.foundation,
    maxPerformance: info.performance,
    earnedPerformance: opts.applicable ? clamp(opts.earned, 0, info.performance) : 0,
    applicable: opts.applicable,
    summary: opts.summary,
    recommendation: opts.recommendation,
  };
}

/** Totals for each of the last six calendar months, oldest first. */
function monthlyTotals(txns: readonly Txn[], now: Date, include: (t: Txn) => boolean): number[] {
  const totals: number[] = [];
  for (let i = 5; i >= 0; i--) {
    const start = new Date(now.getFullYear(), now.getMonth() - i, 1).getTime();
    const end = new Date(now.getFullYear(), now.getMonth() - i + 1, 1).getTime();
    let sum = 0;
    for (const t of txns) {
      const at = t.occurredOn.getTime();
      if (include(t) && at >= start && at < end) sum += t.amountPaise;
    }
    totals.push(sum);
  }
  return totals;
}

const sum = (values: readonly number[]) => values.reduce((s, v) => s + v, 0);

function averagePositive(values: readonly number[]): number {
  const positives = values.filter((v) => v > 0);
  return positives.length === 0 ? 0 : sum(positives) / positives.length;
}

function thresholdScore(value: number, thresholds: readonly [number, number][]): number {
  for (const [threshold, score] of thresholds) {
    if (value >= threshold) return score;
  }
  return 0;
}

function expenseTrendScore(txns: readonly Txn[], now: Date): number {
  const expenses = monthlyTotals(txns, now, (t) => t.type === 'expense');
  const previous = sum(expenses.slice(0, 3)) / 3;
  const current = sum(expenses.slice(3)) / 3;
  if (previous <= 0 && current <= 0) return 0.5;
  if (previous <= 0) return 0.25;
  const change = (current - previous) / previous;
  return clamp(1 - (change + 0.1) / 0.5, 0, 1);
}

function incomeStability(txns: readonly Txn[], now: Date): FinScoreComponent {
  const incomeByMonth = monthlyTotals(txns, now, (t) => t.type === 'income');
  const incomeMonths = incomeByMonth.filter((v) => v > 0).length;
  const totalIncome = sum(incomeByMonth);
  if (totalIncome <= 0) {
    return component('incomeStability', {
      earned: 0,
      applicable: true,
      summary: 'No income has been logged in the last six months.',
      recommendation: 'Add salary, business, freelance or other income.',
    });
  }
  const active = incomeByMonth.filter((v) => v > 0);
  const avg = sum(active) / active.length;
  const variance = sum(active.map((v) => (v - avg) * (v - avg))) / active.length;
  const volatility = avg <= 0 ? 1 : clamp(Math.sqrt(variance) / avg, 0, 1);
  const consistency = 1 - volatility;
  const monthScore = incomeMonths / 6;
  const sources = new Set(txns.filter((t) => t.type === 'income' && t.category).map((t) => t.category)).size;
  const diversity = clamp(sources / 3, 0, 1);
  const earned = CATEGORY_INFO.incomeStability.performance * (consistency * 0.65 + monthScore * 0.2 + diversity * 0.15);
  return component('incomeStability', {
    earned,
    applicable: true,
    summary: `Income was recorded in ${incomeMonths} of the last 6 months with ${Math.max(sources, 1)} source${Math.max(sources, 1) === 1 ? '' : 's'}.`,
    recommendation:
      incomeMonths >= 6 && volatility <= 0.25
        ? 'Keep income regular and continue tracking every credit.'
        : 'Track all income and build predictable monthly inflows.',
  });
}

function savingsDiscipline(txns: readonly Txn[], now: Date): FinScoreComponent {
  const incomeByMonth = monthlyTotals(txns, now, (t) => t.type === 'income');
  const expenseByMonth = monthlyTotals(txns, now, (t) => t.type === 'expense');
  const totalIncome = sum(incomeByMonth);
  if (totalIncome <= 0) {
    return component('savingsDiscipline', {
      earned: 0,
      applicable: false,
      summary: 'Savings discipline activates after income is logged.',
      recommendation: 'Log income first so FinStreak can calculate savings rate.',
    });
  }
  let positiveMonths = 0;
  let incomeMonths = 0;
  let totalSavings = 0;
  incomeByMonth.forEach((income, i) => {
    if (income <= 0) return;
    incomeMonths++;
    const savings = income - expenseByMonth[i];
    totalSavings += savings;
    if (savings > 0) positiveMonths++;
  });
  const rate = totalSavings / totalIncome;
  const rateScore = thresholdScore(rate, [
    [0.3, 1.0],
    [0.2, 0.8],
    [0.1, 0.5],
    [0.0, 0.25],
  ]);
  const consistency = incomeMonths === 0 ? 0 : positiveMonths / incomeMonths;
  const earned = CATEGORY_INFO.savingsDiscipline.performance * (rateScore * 0.7 + consistency * 0.3);
  return component('savingsDiscipline', {
    earned,
    applicable: true,
    summary: `Savings rate is ${pct(rate)} across the last 6 months, positive in ${plural(positiveMonths, 'month')}.`,
    recommendation: rate >= 0.2 ? 'Maintain this savings rhythm and automate transfers where possible.' : 'Aim to save at least 20% of monthly income.',
  });
}

function expenseDiscipline(txns: readonly Txn[], now: Date): FinScoreComponent {
  const expenseTxns = txns.filter((t) => t.type === 'expense');
  if (expenseTxns.length === 0) {
    return component('expenseDiscipline', {
      earned: 0,
      applicable: false,
      summary: 'Expense discipline activates after expenses are logged.',
      recommendation: 'Import SMS/email alerts or add expenses manually.',
    });
  }
  const income = sum(txns.filter((t) => t.type === 'income').map((t) => t.amountPaise));
  const expense = sum(expenseTxns.map((t) => t.amountPaise));
  const discretionary = sum(expenseTxns.filter((t) => WANT_CATEGORIES.has(t.category.toLowerCase())).map((t) => t.amountPaise));
  const wantRatio = expense <= 0 ? 0 : discretionary / expense;
  const spendRatio = income <= 0 ? null : expense / income;
  const controlScore = spendRatio === null ? 1 - wantRatio : clamp(1 - (spendRatio - 0.65) / 0.75, 0, 1);
  const needWantScore = clamp(1 - wantRatio / 0.55, 0, 1);
  const trendScore = expenseTrendScore(txns, now);
  const earned = CATEGORY_INFO.expenseDiscipline.performance * (controlScore * 0.45 + needWantScore * 0.35 + trendScore * 0.2);
  const spendText = spendRatio === null ? '.' : `, with expenses at ${pct(spendRatio)} of income.`;
  return component('expenseDiscipline', {
    earned,
    applicable: true,
    summary: `Discretionary spending is ${pct(wantRatio)} of expenses${spendText}`,
    recommendation:
      wantRatio <= 0.3 && (spendRatio === null || spendRatio <= 0.8)
        ? 'Spending mix looks controlled. Keep reviewing high-value merchants.'
        : 'Reduce shopping, entertainment, cafe and travel spends first.',
  });
}

function budgetDiscipline(txns: readonly Txn[], budgets: readonly Budget[], now: Date): FinScoreComponent {
  const monthBudgets = budgets.filter((b) => b.year === now.getFullYear() && b.month === now.getMonth() + 1);
  if (monthBudgets.length === 0) {
    return component('budgetDiscipline', {
      earned: 0,
      applicable: false,
      summary: 'No active monthly budgets are set.',
      recommendation: 'Create category budgets for this month.',
    });
  }
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
  const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 1).getTime();
  const spentByCategory = new Map<string, number>();
  for (const t of txns) {
    const at = t.occurredOn.getTime();
    if (t.type !== 'expense' || at < monthStart || at >= monthEnd) continue;
    spentByCategory.set(t.category, (spentByCategory.get(t.category) ?? 0) + t.amountPaise);
  }
  let followed = 0;
  let totalLimit = 0;
  let totalSpent = 0;
  for (const budget of monthBudgets) {
    const spent = spentByCategory.get(budget.categoryName) ?? 0;
    totalLimit += budget.limitPaise;
    totalSpent += spent;
    if (spent <= budget.limitPaise) followed++;
  }
  // Budget reviews are not in the rewrite yet, so this part is zero.
  const reviewsThisMonth = 0;
  const reviewScore = 0;
  const creationScore = clamp(monthBudgets.length / 4, 0, 1);
  const adherenceScore = followed / monthBudgets.length;
  const totalScore = totalLimit <= 0 ? 0 : clamp(1 - (totalSpent - totalLimit) / totalLimit, 0, 1);
  const earned = CATEGORY_INFO.budgetDiscipline.performance * (creationScore * 0.25 + adherenceScore * 0.45 + totalScore * 0.2 + reviewScore * 0.1);
  return component('budgetDiscipline', {
    earned,
    applicable: true,
    summary: `${followed} of ${plural(monthBudgets.length, 'budget')} ${monthBudgets.length === 1 ? 'is' : 'are'} within limit this month. ${plural(reviewsThisMonth, 'review')} completed.`,
    recommendation: totalSpent <= totalLimit ? 'Keep reviewing budgets before month-end.' : 'Move overspent categories back under their monthly limit.',
  });
}

function debtManagement(txns: readonly Txn[], input: FinScoreInput): FinScoreComponent {
  const isDebt = (t: Txn) => t.type === 'expense' && DEBT_WORDS.some((w) => `${t.category} ${t.payee}`.toLowerCase().includes(w));
  const debtTxns = txns.filter(isDebt);
  const activeLoans = input.loans.filter((l) => l.isActive);
  const creditCards = input.accounts.filter((a) => a.type === 'credit_card');
  if (activeLoans.length === 0 && creditCards.length === 0 && debtTxns.length === 0) {
    return component('debtManagement', {
      earned: 0,
      applicable: false,
      summary: 'No debt or credit products are being tracked.',
      recommendation: 'Add loans or credit cards if you use them.',
    });
  }
  const incomeByMonth = monthlyTotals(txns, input.now, (t) => t.type === 'income');
  const debtByMonth = monthlyTotals(txns, input.now, isDebt);
  const monthlyIncome = averagePositive(incomeByMonth);
  const monthlyDebt = sum(debtByMonth) / 6;
  const emiRatio = monthlyIncome <= 0 ? 1 : monthlyDebt / monthlyIncome;
  const liabilities = accountsState(input.accounts, input.txns).accounts
    .filter((s) => s.account.type === 'credit_card')
    .reduce((s, a) => s + a.currentPaise, 0);
  const creditPressure = monthlyIncome <= 0 ? 1 : liabilities / monthlyIncome;

  // As in the Flutter app, the last active loan sets the repayment score.
  let repaymentScore = 1;
  for (const loan of activeLoans) {
    if (loan.tenureMonths > 0) {
      repaymentScore = clamp(1 - loan.remainingMonths / loan.tenureMonths, 0, 1);
    }
  }
  let loanHealthScore = 1;
  if (activeLoans.length > 0) {
    const principal = sum(activeLoans.map((l) => l.principalPaise));
    const outstanding = sum(activeLoans.map((l) => l.outstandingPaise));
    if (principal > 0) loanHealthScore = clamp(1 - (outstanding / principal) * 0.5, 0, 1);
  }
  const emiScore = clamp(1 - (emiRatio - 0.15) / 0.35, 0, 1);
  const utilizationScore = clamp(1 - (creditPressure - 0.3) / 1.2, 0, 1);
  const earned =
    CATEGORY_INFO.debtManagement.performance * (emiScore * 0.4 + utilizationScore * 0.25 + repaymentScore * 0.2 + loanHealthScore * 0.15);
  return component('debtManagement', {
    earned,
    applicable: true,
    summary: `Debt payments are about ${pct(emiRatio)} of average income. ${plural(activeLoans.length, 'active loan')}.`,
    recommendation:
      emiRatio <= 0.2 && creditPressure <= 0.3 && repaymentScore >= 0.9
        ? 'Debt load looks manageable. Keep repayments on time.'
        : 'Reduce EMI burden and keep credit utilisation below 30%.',
  });
}

function emergencyFund(txns: readonly Txn[], accounts: readonly Account[], allTxns: readonly Txn[], now: Date): FinScoreComponent {
  const emergencyNames = new Set(
    accounts.filter((a) => EMERGENCY_ACCOUNT_WORDS.some((w) => a.name.toLowerCase().includes(w))).map((a) => a.id),
  );
  if (emergencyNames.size === 0) {
    return component('emergencyFund', {
      earned: 0,
      applicable: false,
      summary: 'No emergency fund account is marked yet.',
      recommendation: 'Create an account named Emergency Fund to track runway.',
    });
  }
  const balance = accountsState(accounts, allTxns).accounts
    .filter((s) => emergencyNames.has(s.account.id))
    .reduce((s, a) => s + a.currentPaise, 0);
  const monthlyExpenses = averagePositive(monthlyTotals(txns, now, (t) => t.type === 'expense'));
  const coverage = monthlyExpenses <= 0 ? 0 : balance / monthlyExpenses;
  const earned = CATEGORY_INFO.emergencyFund.performance * clamp(coverage / 6, 0, 1);
  return component('emergencyFund', {
    earned,
    applicable: true,
    summary: `Emergency fund covers ${coverage.toFixed(1)} ${coverage === 1 ? 'month' : 'months'} of expenses.`,
    recommendation:
      coverage >= 6 ? 'You have strong resilience. Revisit the fund as expenses change.' : 'Build emergency savings toward six months of expenses.',
  });
}

function investmentHabit(txns: readonly Txn[], accounts: readonly Account[], now: Date): FinScoreComponent {
  const investmentAccounts = accounts.filter((a) => INVESTMENT_ACCOUNT_WORDS.some((w) => a.name.toLowerCase().includes(w)));
  const isInvestment = (t: Txn) => t.type === 'expense' && INVESTMENT_WORDS.some((w) => `${t.category} ${t.payee}`.toLowerCase().includes(w));
  const investmentTxns = txns.filter(isInvestment);
  if (investmentAccounts.length === 0 && investmentTxns.length === 0) {
    return component('investmentHabit', {
      earned: 0,
      applicable: false,
      summary: 'No investment activity is being tracked yet.',
      recommendation: 'Start logging SIPs, mutual funds, stocks, PPF or NPS.',
    });
  }
  const income = sum(txns.filter((t) => t.type === 'income').map((t) => t.amountPaise));
  const invested = sum(investmentTxns.map((t) => t.amountPaise));
  const investRate = income <= 0 ? 0 : invested / income;
  const activeMonths = monthlyTotals(txns, now, isInvestment).filter((v) => v > 0).length;
  const diversification = clamp(investmentAccounts.length / 3, 0, 1);
  const earned =
    CATEGORY_INFO.investmentHabit.performance * (clamp(investRate / 0.2, 0, 1) * 0.45 + (activeMonths / 6) * 0.35 + diversification * 0.2);
  return component('investmentHabit', {
    earned,
    applicable: true,
    summary: `Investment activity appears in ${activeMonths} of the last 6 months.`,
    recommendation:
      activeMonths >= 6 && investRate >= 0.15 ? 'Stay consistent and diversify across long-term instruments.' : 'Set a recurring monthly SIP or investment contribution.',
  });
}

function finstreakConsistency(streak: StreakState, now: Date): FinScoreComponent {
  const recentKeys = new Set<string>();
  for (let i = 0; i < 30; i++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    recentKeys.add(`${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`);
  }
  const reconciled = streak.history.filter((key) => {
    const [y, m, d] = key.split('-').map(Number);
    return recentKeys.has(`${y}-${m}-${d}`);
  }).length;
  const recentConsistency = reconciled / 30;
  const current = effectiveStreak(streak, now);
  const streakScore = clamp(current / 30, 0, 1);
  const lifetimeScore = clamp(streak.totalDays / STREAK_GOAL_DAYS, 0, 1);
  const earned = CATEGORY_INFO.finstreakConsistency.performance * (recentConsistency * 0.45 + streakScore * 0.35 + lifetimeScore * 0.2);
  return component('finstreakConsistency', {
    earned,
    applicable: true,
    summary: `You reconciled ${reconciled} of the last 30 days; current streak is ${current}.`,
    recommendation: reconciled >= 24 ? 'Great consistency. Keep the daily reconcile habit alive.' : 'Reconcile daily and complete weekly reviews to lift FinScore.',
  });
}

function financialGoals(goals: readonly Goal[], contributions: readonly Contribution[], now: Date): FinScoreComponent {
  if (goals.length === 0) {
    return component('financialGoals', {
      earned: 0,
      applicable: false,
      summary: 'No financial goals have been created yet.',
      recommendation: 'Create at least one goal with a target amount.',
    });
  }
  const valid = goals.filter((g) => g.targetPaise > 0);
  const avgProgress =
    valid.length === 0 ? 0 : sum(valid.map((g) => clamp(goalProgress(g, contributions.filter((c) => c.goalId === g.id)).percentage / 100, 0, 1))) / valid.length;
  const activeScore = clamp(valid.length / 3, 0, 1);
  let contributionScore = 0;
  if (contributions.length > 0) {
    const threeMonthsAgo = now.getTime() - 90 * DAY_MS;
    const recentGoals = new Set(contributions.filter((c) => c.date.getTime() > threeMonthsAgo).map((c) => c.goalId));
    contributionScore = valid.length === 0 ? 0 : clamp(recentGoals.size / valid.length, 0, 1);
  }
  const earned = CATEGORY_INFO.financialGoals.performance * (activeScore * 0.25 + avgProgress * 0.5 + contributionScore * 0.25);
  return component('financialGoals', {
    earned,
    applicable: true,
    summary: `${plural(valid.length, 'goal')} tracked with ${pct(avgProgress)} average progress.`,
    recommendation: avgProgress >= 0.6 ? 'Goal progress is strong. Keep contributions regular.' : 'Add recurring contributions toward your top goal.',
  });
}

function financialLearning(learning: readonly { completed: boolean; score: number }[]): FinScoreComponent {
  if (learning.length === 0) {
    return component('financialLearning', {
      earned: 0,
      applicable: true,
      summary: 'No learning activity recorded yet.',
      recommendation: 'Complete a financial lesson to start earning points.',
    });
  }
  const completed = learning.filter((p) => p.completed);
  const avgScore = completed.length === 0 ? 0 : sum(completed.map((p) => p.score)) / completed.length;
  const completionScore = clamp(completed.length / 10, 0, 1);
  const quizScore = clamp(avgScore / 100, 0, 1);
  const earned = CATEGORY_INFO.financialLearning.performance * (completionScore * 0.6 + quizScore * 0.4);
  return component('financialLearning', {
    earned,
    applicable: true,
    summary: `${plural(completed.length, 'lesson')} completed. Average score: ${roundHalfAway(avgScore)}%.`,
    recommendation: completed.length >= 5 && avgScore >= 70 ? 'Excellent learning streak! Explore advanced topics.' : 'Complete more lessons and aim for higher quiz scores.',
  });
}

export function finScoreLabel(score: number): FinScoreResult['label'] {
  if (score >= 80) return 'Excellent';
  if (score >= 60) return 'Good';
  if (score >= 40) return 'Fair';
  return 'Needs work';
}

/** Works out the FinScore from the user's data. Missing data scores zero rather than failing. */
export function computeFinScore(input: FinScoreInput): FinScoreResult {
  const { now, txns } = input;
  const windowStart = new Date(now.getFullYear(), now.getMonth() - 5, 1).getTime();
  const recent = txns.filter((t) => t.occurredOn.getTime() >= windowStart && t.occurredOn.getTime() <= now.getTime());

  const components: FinScoreComponent[] = [
    incomeStability(recent, now),
    savingsDiscipline(recent, now),
    expenseDiscipline(recent, now),
    budgetDiscipline(recent, input.budgets, now),
    debtManagement(recent, input),
    emergencyFund(recent, input.accounts, input.txns, now),
    investmentHabit(recent, input.accounts, now),
    finstreakConsistency(input.streak, now),
    financialGoals(input.goals, input.contributions, now),
    financialLearning(input.learning ?? []),
  ];

  // Every component's foundation counts, applicable or not. Performance is scaled to its target.
  const foundation = sum(components.map((c) => c.foundation));
  const rawPerformance = sum(components.map((c) => c.earnedPerformance));
  const earnedPerformance = clamp((rawPerformance / RAW_PERFORMANCE_TARGET) * PERFORMANCE_TARGET, 0, PERFORMANCE_TARGET);
  const score = clamp(roundHalfAway(foundation + earnedPerformance), 0, 100);
  return {
    score,
    label: finScoreLabel(score),
    topPercent: clamp(100 - score, 1, 99),
    components,
  };
}
