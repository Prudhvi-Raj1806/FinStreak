import type { Txn } from './activity';

/** One part of a split transaction. */
export interface SplitLine {
  category: string;
  amountPaise: number;
  note: string;
}

/** The parts of each split transaction, by transaction id. */
export type SplitsByTxn = ReadonlyMap<string, readonly SplitLine[]>;

/**
 * A split counts only while its lines add up to the transaction's amount, with
 * at least two lines, each above zero.
 */
export function splitMatches(txn: Pick<Txn, 'amountPaise'>, lines: readonly SplitLine[]): boolean {
  if (lines.length < 2) return false;
  if (lines.some((l) => l.amountPaise <= 0)) return false;
  return lines.reduce((s, l) => s + l.amountPaise, 0) === txn.amountPaise;
}

/**
 * The transactions as spending: each valid split is replaced by one row per
 * part, in that part's category. The parts keep the transaction's id, so totals
 * are unchanged and only the categories differ. Use this for anything counted by
 * category, and the plain list for anything that shows or edits a transaction.
 */
export function spendTxns(txns: readonly Txn[], splits: SplitsByTxn): Txn[] {
  if (splits.size === 0) return [...txns];
  return txns.flatMap((t) => {
    const lines = splits.get(t.id);
    if (!lines || !splitMatches(t, lines)) return [t];
    return lines.map((l) => ({ ...t, category: l.category, amountPaise: l.amountPaise }));
  });
}

/** What the split screen says about the amounts entered so far. */
export type SplitCheck = { ok: true } | { ok: false; leftPaise: number };

/** `leftPaise` is what still has to be assigned, or negative when the parts are over the amount. */
export function checkSplit(totalPaise: number, partsPaise: readonly number[]): SplitCheck {
  const leftPaise = totalPaise - partsPaise.reduce((s, p) => s + p, 0);
  return leftPaise === 0 ? { ok: true } : { ok: false, leftPaise };
}
