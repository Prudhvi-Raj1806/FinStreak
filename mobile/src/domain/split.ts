
export interface SplitExpense {
  id: string;
  groupId: string;
  amountPaise: number;
  paidBy: string;
  sharedWith: string[];
  date: Date;
}

export interface SplitSettlement {
  id: string;
  groupId: string;
  fromId: string;
  toId: string;
  amountPaise: number;
  date: Date;
}

export interface SplitTransfer {
  fromId: string;
  toId: string;
  amountPaise: number;
}

export const ME = 'me';

/**
 * Divides `totalPaise` equally between `memberIds`. Leftover paise go to the
 * first members in sorted id order, so the shares always add up exactly.
 */
export function equalShares(totalPaise: number, memberIds: string[]): Record<string, number> {
  if (memberIds.length === 0) return {};
  const ids = [...memberIds].sort();
  const base = Math.floor(totalPaise / ids.length);
  const remainder = totalPaise % ids.length;
  const out: Record<string, number> = {};
  ids.forEach((id, i) => {
    out[id] = base + (i < remainder ? 1 : 0);
  });
  return out;
}

/** Net position per member: positive is owed, negative owes. Sums to zero. */
export function computeNetBalances(
  memberIds: string[],
  expenses: SplitExpense[],
  settlements: SplitSettlement[],
): Record<string, number> {
  const net: Record<string, number> = {};
  for (const id of memberIds) net[id] = 0;
  const add = (id: string, delta: number) => {
    net[id] = (net[id] ?? 0) + delta;
  };
  for (const e of expenses) {
    add(e.paidBy, e.amountPaise);
    for (const [id, share] of Object.entries(equalShares(e.amountPaise, e.sharedWith))) {
      add(id, -share);
    }
  }
  for (const s of settlements) {
    add(s.fromId, s.amountPaise);
    add(s.toId, -s.amountPaise);
  }
  return net;
}

/** Greedy plan that clears every debt: largest debtor pays largest creditor. */
export function suggestSettlements(net: Record<string, number>): SplitTransfer[] {
  const ids = Object.keys(net).sort();
  const debtors: { id: string; amount: number }[] = [];
  const creditors: { id: string; amount: number }[] = [];
  for (const id of ids) {
    const v = net[id];
    if (v < 0) debtors.push({ id, amount: -v });
    if (v > 0) creditors.push({ id, amount: v });
  }
  const transfers: SplitTransfer[] = [];
  let i = 0;
  let j = 0;
  while (i < debtors.length && j < creditors.length) {
    const amount = Math.min(debtors[i].amount, creditors[j].amount);
    transfers.push({ fromId: debtors[i].id, toId: creditors[j].id, amountPaise: amount });
    debtors[i].amount -= amount;
    creditors[j].amount -= amount;
    if (debtors[i].amount === 0) i++;
    if (creditors[j].amount === 0) j++;
  }
  return transfers;
}

