/** One part of a split transaction. */
export interface SplitLine {
  categoryId: string;
  categoryName: string;
  amountPaise: number;
  note?: string;
}

/** The minimal transaction shape the split rules read. */
export interface SplittableTxn {
  id: string;
  type: string;
  amountPaise: number;
  categoryId: string;
  categoryName: string;
  date: Date;
  payee: string;
  tag?: string | null;
}

/**
 * A split counts only while its lines add up to the transaction's amount, with
 * at least two lines, each above zero.
 */
export function splitMatches(txn: SplittableTxn, lines: SplitLine[]): boolean {
  if (lines.length < 2) return false;
  if (lines.some((l) => l.amountPaise <= 0)) return false;
  const total = lines.reduce((s, l) => s + l.amountPaise, 0);
  return total === txn.amountPaise;
}

/** One spending row after splits are applied. */
export interface SpendRow {
  transactionId: string;
  type: string;
  date: Date;
  categoryId: string;
  categoryName: string;
  paise: number;
  payee: string;
  tag?: string | null;
}

/** Expands transactions into rows, using each valid split in place of the whole. */
export function expandSpendRows(
  txns: SplittableTxn[],
  splitsByTxn: Record<string, SplitLine[]>,
): SpendRow[] {
  const rows: SpendRow[] = [];
  for (const t of txns) {
    const lines = splitsByTxn[t.id];
    if (lines && splitMatches(t, lines)) {
      for (const l of lines) {
        rows.push({
          transactionId: t.id,
          type: t.type,
          date: t.date,
          categoryId: l.categoryId,
          categoryName: l.categoryName,
          paise: l.amountPaise,
          payee: t.payee,
          tag: t.tag,
        });
      }
    } else {
      rows.push({
        transactionId: t.id,
        type: t.type,
        date: t.date,
        categoryId: t.categoryId,
        categoryName: t.categoryName,
        paise: t.amountPaise,
        payee: t.payee,
        tag: t.tag,
      });
    }
  }
  return rows;
}
