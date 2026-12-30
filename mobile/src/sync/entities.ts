import type { UnparsedMessage } from '@/domain/unparsed';
import type { Budget } from '@/domain/budgets';
import type { Contribution, Goal } from '@/domain/goals';
import type { StoredBill, RecurringFrequency } from '@/domain/recurring';
import type { Loan, LoanType } from '@/domain/loans';
import type { HoldingType, SipFrequency, StoredHolding, StoredSip } from '@/domain/investments';
import type { CustomCategory, CategoryType } from '@/domain/categories';
import type { TransactionTag } from '@/domain/tags';
import type { SavingsRuleType, StoredSavingsRule, SweepRecord } from '@/domain/savings';
import type { SplitLine } from '@/domain/transactionSplits';
import type { SplitExpense, SplitFriend, SplitGroup, SplitSettlement } from '@/domain/split';
import { formatIsoDate } from '@/domain/dates';
import { GROUP_TYPES } from '@/domain/split';
import type { ServerRow } from './store';
import { EMPTY_STREAK, type StreakState } from '@/domain/streak';
import { idFromKey } from './ids';

/** A split expense as the app keeps it: the domain record plus its description. */
export type SplitExpenseRecord = SplitExpense & { description: string };

/*
 * Row mappers for the tables the ledger keeps in the sync store. Each pair turns
 * an app model into the server's columns and back. The server sends bigint and
 * numeric columns as strings, and date columns as dates or timestamps, so the
 * readers convert them explicitly.
 */

/** Reads a server date (YYYY-MM-DD, or a timestamp that starts with one) as a local calendar date. */
export function parseServerDate(value: unknown): Date {
  const text = String(value);
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(text);
  if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return new Date(text);
}

/** Rows the user has not deleted. */
export function liveRows(rows: ServerRow[]): ServerRow[] {
  return rows.filter((r) => r.deleted_at === null || r.deleted_at === undefined);
}

/** The streak row id: derived from the uid, so it is unique across users (the server key is global). */
export function streakRowId(uid: string): string {
  return idFromKey(`streak:${uid}`);
}

export function streakToRow(id: string, s: StreakState): ServerRow {
  return {
    id,
    current_streak: s.currentStreak,
    longest_streak: s.longestStreak,
    total_days: s.totalDays,
    reconcile_history: s.history,
    last_reconciled: s.lastReconciled,
    recovery_month: s.recoveryMonth,
    deleted_at: null,
  };
}

/** The user's streak from the store rows (one row per user), or an empty streak. */
export function streakFromRows(rows: ServerRow[]): StreakState {
  const row = liveRows(rows)[0];
  if (!row) return EMPTY_STREAK;
  return {
    currentStreak: Number(row.current_streak) || 0,
    longestStreak: Number(row.longest_streak) || 0,
    totalDays: Number(row.total_days) || 0,
    history: Array.isArray(row.reconcile_history) ? row.reconcile_history.map(String) : [],
    lastReconciled: row.last_reconciled ? String(row.last_reconciled) : null,
    recoveryMonth: row.recovery_month ? String(row.recovery_month) : null,
  };
}

/** The row that marks a transaction as split. Its parts are in transaction_split_lines. */
export function transactionSplitToRow(transactionId: string): ServerRow {
  return { transaction_id: transactionId, deleted_at: null };
}

export function splitLineToRow(id: string, transactionId: string, line: SplitLine): ServerRow {
  return {
    id,
    transaction_id: transactionId,
    category_id: line.category,
    category_name: line.category,
    amount_paise: line.amountPaise,
    note: line.note,
    deleted_at: null,
  };
}

/** The parts of every split transaction, largest part first. */
export function splitsFromRows(splitRows: ServerRow[], lineRows: ServerRow[]): Map<string, SplitLine[]> {
  const splits = new Map<string, SplitLine[]>(liveRows(splitRows).map((r) => [String(r.transaction_id), []]));
  for (const r of liveRows(lineRows)) {
    splits.get(String(r.transaction_id))?.push({
      category: String(r.category_name),
      amountPaise: Number(r.amount_paise),
      note: String(r.note ?? ''),
    });
  }
  for (const lines of splits.values()) lines.sort((a, b) => b.amountPaise - a.amountPaise);
  return splits;
}

export function unparsedToRow(m: UnparsedMessage): ServerRow {
  return {
    id: m.id,
    body: m.body,
    received_at: m.receivedAt ? m.receivedAt.toISOString() : null,
    deleted_at: null,
  };
}

export function unparsedFromRow(r: ServerRow): UnparsedMessage {
  return {
    id: String(r.id),
    body: String(r.body ?? ''),
    // A full instant, not a calendar date, so the time is kept.
    receivedAt: r.received_at ? new Date(String(r.received_at)) : null,
  };
}

export function budgetToRow(b: Budget): ServerRow {
  return {
    id: b.id,
    category_id: b.categoryName,
    category_name: b.categoryName,
    limit_paise: b.limitPaise,
    year: b.year,
    month: b.month,
    deleted_at: null,
  };
}

export function budgetFromRow(r: ServerRow): Budget {
  return {
    id: String(r.id),
    categoryName: String(r.category_name),
    limitPaise: Number(r.limit_paise),
    year: Number(r.year),
    month: Number(r.month),
  };
}

export function goalToRow(g: Goal): ServerRow {
  return {
    id: g.id,
    name: g.name,
    target_paise: g.targetPaise,
    saved_paise: 0,
    target_date: g.targetDate ? formatIsoDate(g.targetDate) : null,
    reminders_enabled: false,
    deleted_at: null,
  };
}

export function goalFromRow(r: ServerRow): Goal {
  return {
    id: String(r.id),
    name: String(r.name),
    targetPaise: Number(r.target_paise),
    targetDate: r.target_date === null || r.target_date === undefined ? null : parseServerDate(r.target_date),
  };
}

export function contributionToRow(c: Contribution): ServerRow {
  return {
    id: c.id,
    goal_id: c.goalId,
    amount_paise: c.amountPaise,
    contributed_at: c.date.toISOString(),
    is_recurring: false,
    frequency: null,
    deleted_at: null,
  };
}

export function contributionFromRow(r: ServerRow): Contribution {
  return {
    id: String(r.id),
    goalId: String(r.goal_id),
    amountPaise: Number(r.amount_paise),
    date: new Date(String(r.contributed_at)),
  };
}

/** `accountName` goes with the row because the server requires it. */
export function billToRow(b: StoredBill, accountName: string): ServerRow {
  return {
    id: b.id,
    name: b.name,
    amount_paise: b.amountPaise,
    frequency: b.frequency,
    next_due: formatIsoDate(b.nextDue),
    category_id: b.categoryName,
    category_name: b.categoryName,
    account_id: b.accountId,
    account_name: accountName,
    active: b.active,
    deleted_at: null,
  };
}

export function billFromRow(r: ServerRow): StoredBill {
  return {
    id: String(r.id),
    name: String(r.name),
    amountPaise: Number(r.amount_paise),
    frequency: r.frequency as RecurringFrequency,
    nextDue: parseServerDate(r.next_due),
    active: Boolean(r.active),
    categoryName: String(r.category_name),
    accountId: r.account_id === null || r.account_id === undefined ? null : String(r.account_id),
  };
}

export function loanToRow(l: Loan): ServerRow {
  return {
    id: l.id,
    name: l.name,
    type: l.type,
    principal_paise: l.principalPaise,
    outstanding_paise: l.outstandingPaise,
    emi_paise: l.emiPaise,
    interest_rate: l.interestRate,
    tenure_months: l.tenureMonths,
    remaining_months: l.remainingMonths,
    start_date: formatIsoDate(l.startDate),
    next_due_date: formatIsoDate(l.nextDueDate),
    is_active: l.isActive,
    monthly_reconciled_at: l.monthlyReconciledAt ? l.monthlyReconciledAt.toISOString() : null,
    deleted_at: null,
  };
}

export function loanFromRow(r: ServerRow): Loan {
  return {
    id: String(r.id),
    name: String(r.name),
    type: r.type as LoanType,
    principalPaise: Number(r.principal_paise),
    outstandingPaise: Number(r.outstanding_paise),
    emiPaise: Number(r.emi_paise),
    interestRate: Number(r.interest_rate),
    tenureMonths: Number(r.tenure_months),
    remainingMonths: Number(r.remaining_months),
    startDate: parseServerDate(r.start_date),
    nextDueDate: parseServerDate(r.next_due_date),
    isActive: Boolean(r.is_active),
    monthlyReconciledAt:
      r.monthly_reconciled_at === null || r.monthly_reconciled_at === undefined
        ? null
        : new Date(String(r.monthly_reconciled_at)),
  };
}

export function holdingToRow(h: StoredHolding): ServerRow {
  return {
    id: h.id,
    name: h.name,
    type: h.type,
    invested_paise: h.investedPaise,
    current_paise: h.currentPaise,
    deleted_at: null,
  };
}

export function holdingFromRow(r: ServerRow): StoredHolding {
  return {
    id: String(r.id),
    name: String(r.name),
    type: r.type as HoldingType,
    investedPaise: Number(r.invested_paise),
    currentPaise: Number(r.current_paise),
  };
}

export function sipToRow(s: StoredSip): ServerRow {
  return {
    id: s.id,
    name: s.name,
    amount_paise: s.amountPaise,
    frequency: s.frequency,
    next_date: formatIsoDate(s.nextDate),
    active: s.active,
    deleted_at: null,
  };
}

export function sipFromRow(r: ServerRow): StoredSip {
  return {
    id: String(r.id),
    name: String(r.name),
    amountPaise: Number(r.amount_paise),
    frequency: r.frequency as SipFrequency,
    nextDate: parseServerDate(r.next_date),
    active: Boolean(r.active),
  };
}

export function categoryToRow(c: CustomCategory): ServerRow {
  return { id: c.id, name: c.name, type: c.type, icon_key: 'tag', color_key: 'slate', deleted_at: null };
}

export function categoryFromRow(r: ServerRow): CustomCategory {
  return { id: String(r.id), name: String(r.name), type: r.type as CategoryType };
}

export function tagToRow(t: TransactionTag): ServerRow {
  return { id: t.id, label: t.label, emoji: t.emoji, deleted_at: null };
}

export function tagFromRow(r: ServerRow): TransactionTag {
  return { id: String(r.id), label: String(r.label), emoji: String(r.emoji) };
}

export function sweepToRow(s: SweepRecord): ServerRow {
  return {
    key: s.key,
    rule_id: s.ruleId,
    amount_paise: s.amountPaise,
    goal_id: s.goalId,
    swept_on: s.date.toISOString(),
  };
}

export function sweepFromRow(r: ServerRow): SweepRecord {
  return {
    key: String(r.key),
    ruleId: String(r.rule_id),
    amountPaise: Number(r.amount_paise),
    goalId: r.goal_id === null || r.goal_id === undefined ? null : String(r.goal_id),
    date: new Date(String(r.swept_on)),
  };
}

export function savingsRuleToRow(r: StoredSavingsRule): ServerRow {
  return {
    id: r.id,
    name: r.name,
    type: r.type,
    amount_paise: r.amountPaise,
    day_of_month: r.dayOfMonth ?? null,
    percent: r.percent ?? null,
    goal_id: r.goalId ?? null,
    active: r.active,
    // Sent every time so an edit (such as pausing) never moves the start date.
    created_at: r.createdAt.toISOString(),
    deleted_at: null,
  };
}

export function savingsRuleFromRow(r: ServerRow): StoredSavingsRule {
  return {
    id: String(r.id),
    name: String(r.name),
    type: r.type as SavingsRuleType,
    amountPaise: Number(r.amount_paise),
    dayOfMonth: r.day_of_month === null || r.day_of_month === undefined ? undefined : Number(r.day_of_month),
    percent: r.percent === null || r.percent === undefined ? undefined : Number(r.percent),
    goalId: r.goal_id === null || r.goal_id === undefined ? null : String(r.goal_id),
    active: Boolean(r.active),
    createdAt: new Date(String(r.created_at ?? r.updated_at)),
  };
}

/*
 * Split bills. A group carries its members in member_ids, so membership syncs
 * with it. Member ids are 'me' or a friend's id; friend ids are UUIDs.
 */

export function friendToRow(f: SplitFriend): ServerRow {
  return { id: f.id, name: f.name, phone: null, deleted_at: null };
}

export function friendFromRow(r: ServerRow): SplitFriend {
  return { id: String(r.id), name: String(r.name) };
}

export function groupToRow(g: SplitGroup): ServerRow {
  return {
    id: g.id,
    name: g.name,
    member_ids: g.memberIds,
    group_type: g.groupType ?? null,
    starts_on: g.startsOn ? formatIsoDate(g.startsOn) : null,
    ends_on: g.endsOn ? formatIsoDate(g.endsOn) : null,
    deleted_at: null,
  };
}

export function groupFromRow(r: ServerRow): SplitGroup {
  const members = Array.isArray(r.member_ids) ? r.member_ids.map(String) : [];
  const type = GROUP_TYPES.find((t) => t === r.group_type);
  return {
    id: String(r.id),
    name: String(r.name),
    memberIds: members,
    // Only the details that are set are read, so a group without them is unchanged.
    ...(type ? { groupType: type } : {}),
    ...(r.starts_on ? { startsOn: parseServerDate(r.starts_on) } : {}),
    ...(r.ends_on ? { endsOn: parseServerDate(r.ends_on) } : {}),
  };
}

export function splitExpenseToRow(e: SplitExpenseRecord): ServerRow {
  return {
    id: e.id,
    group_id: e.groupId,
    description: e.description,
    amount_paise: e.amountPaise,
    paid_by: e.paidBy,
    shared_with: e.sharedWith,
    spent_on: e.date.toISOString(),
    deleted_at: null,
  };
}

export function splitExpenseFromRow(r: ServerRow): SplitExpenseRecord {
  return {
    id: String(r.id),
    groupId: String(r.group_id),
    description: String(r.description),
    amountPaise: Number(r.amount_paise),
    paidBy: String(r.paid_by),
    sharedWith: Array.isArray(r.shared_with) ? r.shared_with.map(String) : [],
    date: new Date(String(r.spent_on)),
  };
}

export function settlementToRow(s: SplitSettlement): ServerRow {
  return {
    id: s.id,
    group_id: s.groupId,
    from_key: s.fromId,
    to_key: s.toId,
    amount_paise: s.amountPaise,
    settled_on: s.date.toISOString(),
    deleted_at: null,
  };
}

export function settlementFromRow(r: ServerRow): SplitSettlement {
  return {
    id: String(r.id),
    groupId: String(r.group_id),
    fromId: String(r.from_key),
    toId: String(r.to_key),
    amountPaise: Number(r.amount_paise),
    date: new Date(String(r.settled_on)),
  };
}
