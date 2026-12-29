import type { Txn } from './activity';
import { startOfDay } from './dates';

/** The order the Activity list is shown in. */
export type ActivitySort = 'newest' | 'oldest' | 'high' | 'low';

/** The three kinds a person chooses between. A transfer is one kind, though it is stored as two rows. */
export type ActivityKind = 'expense' | 'income' | 'transfer';

/** What the "Filter & sort" sheet holds. An empty list, an empty name or a null limit means "any". */
export interface ActivityFilterState {
  sort: ActivitySort;
  kinds: ActivityKind[];
  accountIds: string[];
  name: string;
  tagIds: string[];
  minPaise: number | null;
  maxPaise: number | null;
  /** First and last day to include. The time of day is ignored. */
  from: Date | null;
  to: Date | null;
}

export const NO_FILTER: ActivityFilterState = {
  sort: 'newest',
  kinds: [],
  accountIds: [],
  name: '',
  tagIds: [],
  minPaise: null,
  maxPaise: null,
  from: null,
  to: null,
};

function kindOf(t: Txn): ActivityKind {
  return t.type === 'expense' || t.type === 'income' ? t.type : 'transfer';
}

/** How many parts of the sheet are in use, counting a changed sort as one. */
export function activeFilterCount(f: ActivityFilterState): number {
  return [
    f.sort !== 'newest',
    f.kinds.length > 0,
    f.accountIds.length > 0,
    f.name.trim() !== '',
    f.tagIds.length > 0,
    f.minPaise !== null || f.maxPaise !== null,
    f.from !== null || f.to !== null,
  ].filter(Boolean).length;
}

/** Puts limits entered the wrong way round in order, so "500 to 100" means "100 to 500". */
export function normaliseFilter(f: ActivityFilterState): ActivityFilterState {
  const next = { ...f, name: f.name.trim() };
  if (f.minPaise !== null && f.maxPaise !== null && f.minPaise > f.maxPaise) {
    next.minPaise = f.maxPaise;
    next.maxPaise = f.minPaise;
  }
  if (f.from && f.to && f.from > f.to) {
    next.from = f.to;
    next.to = f.from;
  }
  return next;
}

/**
 * The transactions the sheet lets through, in the chosen order. A transfer
 * appears once, as its money-out row, and matches either of its two accounts.
 */
export function applyActivityFilter(txns: readonly Txn[], f: ActivityFilterState): Txn[] {
  const reaches = new Map<string, string | null>();
  for (const t of txns) if (t.type === 'transfer_in' && t.transferRef) reaches.set(t.transferRef, t.accountId);

  const name = f.name.trim().toLowerCase();
  const from = f.from ? startOfDay(f.from).getTime() : null;
  const to = f.to ? startOfDay(f.to).getTime() : null;

  const kept = txns.filter((t) => {
    if (t.type === 'transfer_in') return false;
    if (f.kinds.length > 0 && !f.kinds.includes(kindOf(t))) return false;
    if (f.accountIds.length > 0) {
      const other = t.transferRef ? reaches.get(t.transferRef) : null;
      if (!f.accountIds.some((id) => id === t.accountId || id === other)) return false;
    }
    if (name !== '' && !t.payee.toLowerCase().includes(name)) return false;
    if (f.tagIds.length > 0 && !(t.tagId && f.tagIds.includes(t.tagId))) return false;
    if (f.minPaise !== null && t.amountPaise < f.minPaise) return false;
    if (f.maxPaise !== null && t.amountPaise > f.maxPaise) return false;
    const day = startOfDay(t.occurredOn).getTime();
    if (from !== null && day < from) return false;
    if (to !== null && day > to) return false;
    return true;
  });

  const newest = (a: Txn, b: Txn) => b.occurredOn.getTime() - a.occurredOn.getTime();
  const order: Record<ActivitySort, (a: Txn, b: Txn) => number> = {
    newest,
    oldest: (a, b) => -newest(a, b),
    high: (a, b) => b.amountPaise - a.amountPaise || newest(a, b),
    low: (a, b) => a.amountPaise - b.amountPaise || newest(a, b),
  };
  return kept.sort(order[f.sort]);
}
