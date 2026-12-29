/** Uneven shares, and balances across groups, for split bills. */
import { reportDate } from './reportHtml';
import {
  ME,
  computeNetBalances,
  equalShares,
  suggestSettlements,
  type SplitExpense,
  type SplitGroup,
  type SplitSettlement,
  type SplitTransfer,
} from './split';

export type ShareResult = { ok: true; shares: Record<string, number> } | { ok: false; error: string };

/** Shares typed as amounts. They must add up to the whole bill. */
export function sharesByAmount(totalPaise: number, amounts: Record<string, number>, money: (paise: number) => string): ShareResult {
  const left = totalPaise - Object.values(amounts).reduce((s, v) => s + v, 0);
  if (left > 0) return { ok: false, error: `${money(left)} is still left to split.` };
  if (left < 0) return { ok: false, error: `The shares are ${money(-left)} more than the bill.` };
  return { ok: true, shares: withoutZero(amounts) };
}

/**
 * Shares typed as percentages, which must add up to 100. Each share is rounded
 * down, and the leftover paise go to the shares that lost the most by rounding.
 */
export function sharesByPercent(totalPaise: number, percents: Record<string, number>): ShareResult {
  const total = Object.values(percents).reduce((s, v) => s + v, 0);
  if (Math.abs(total - 100) > 0.001) return { ok: false, error: `The percentages add up to ${Number(total.toFixed(2))}%, not 100%.` };
  const exact = Object.entries(percents).map(([id, percent]) => ({ id, value: (totalPaise * percent) / 100 }));
  const shares = Object.fromEntries(exact.map((e) => [e.id, Math.floor(e.value + 1e-6)]));
  let left = totalPaise - Object.values(shares).reduce((s, v) => s + v, 0);
  const byLoss = [...exact].sort((a, b) => b.value - shares[b.id] - (a.value - shares[a.id]) || a.id.localeCompare(b.id));
  for (let i = 0; left > 0; i = (i + 1) % byLoss.length, left--) shares[byLoss[i].id] += 1;
  return { ok: true, shares: withoutZero(shares) };
}

function withoutZero(shares: Record<string, number>): Record<string, number> {
  return Object.fromEntries(Object.entries(shares).filter(([, paise]) => paise > 0));
}

type DescribedExpense = SplitExpense & { description: string };

/** One bill as the user entered it. */
export interface SplitBill {
  /** The stored rows that make up the bill. */
  ids: string[];
  description: string;
  amountPaise: number;
  paidBy: string;
  date: Date;
  shares: Record<string, number>;
}

/**
 * Puts stored rows back together as bills. A row can only hold an equal split, so
 * an uneven bill is saved as one row per person, all with the same time to the
 * millisecond, payer and description.
 */
export function billsFrom(expenses: readonly DescribedExpense[]): SplitBill[] {
  const bills = new Map<string, SplitBill>();
  for (const e of expenses) {
    const key = e.sharedWith.length === 1 ? [e.groupId, e.date.getTime(), e.paidBy, e.description].join('|') : e.id;
    const shares = equalShares(e.amountPaise, e.sharedWith);
    const bill = bills.get(key);
    if (!bill) {
      bills.set(key, { ids: [e.id], description: e.description, amountPaise: e.amountPaise, paidBy: e.paidBy, date: e.date, shares });
      continue;
    }
    bill.ids.push(e.id);
    bill.amountPaise += e.amountPaise;
    for (const [id, paise] of Object.entries(shares)) bill.shares[id] = (bill.shares[id] ?? 0) + paise;
  }
  return [...bills.values()];
}

export interface FriendBalance {
  friendId: string;
  /** Positive when the friend owes the user. */
  paise: number;
  /** The payments, one per group, that would clear it. */
  payments: (SplitTransfer & { groupId: string })[];
}

/** What stands between the user and each friend across all groups, largest first. */
export function friendBalances(
  groups: readonly SplitGroup[],
  expenses: readonly SplitExpense[],
  settlements: readonly SplitSettlement[],
): FriendBalance[] {
  const byFriend = new Map<string, FriendBalance>();
  for (const g of groups) {
    const net = computeNetBalances(
      g.memberIds,
      expenses.filter((e) => e.groupId === g.id),
      settlements.filter((s) => s.groupId === g.id),
    );
    for (const t of suggestSettlements(net)) {
      if (t.fromId !== ME && t.toId !== ME) continue;
      const friendId = t.fromId === ME ? t.toId : t.fromId;
      const entry = byFriend.get(friendId) ?? { friendId, paise: 0, payments: [] };
      entry.paise += t.toId === ME ? t.amountPaise : -t.amountPaise;
      entry.payments.push({ ...t, groupId: g.id });
      byFriend.set(friendId, entry);
    }
  }
  return [...byFriend.values()].sort((a, b) => Math.abs(b.paise) - Math.abs(a.paise));
}

/** A group's type and dates as one line, such as "Trip · 5 Jan 2027 to 9 Jan 2027". Empty when neither is set. */
export function groupDetailsLabel(group: Pick<SplitGroup, 'groupType' | 'startsOn' | 'endsOn'>): string {
  const parts: string[] = [];
  if (group.groupType) parts.push(group.groupType);
  if (group.startsOn && group.endsOn) parts.push(`${reportDate(group.startsOn)} to ${reportDate(group.endsOn)}`);
  return parts.join(' · ');
}
