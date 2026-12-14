export interface SpendLine {
  label: string;
  paise: number;
  count: number;
}

/**
 * Totals items under the label `labelOf` returns for each one, largest first.
 * Missing or blank labels go under `untitled`.
 */
export function spendBy<T>(
  items: Iterable<T>,
  labelOf: (item: T) => string | null | undefined,
  paiseOf: (item: T) => number,
  untitled = 'Untagged',
): SpendLine[] {
  const totals = new Map<string, { paise: number; count: number }>();
  for (const item of items) {
    const raw = labelOf(item);
    const label = raw == null || raw.trim() === '' ? untitled : raw;
    const cur = totals.get(label) ?? { paise: 0, count: 0 };
    totals.set(label, { paise: cur.paise + paiseOf(item), count: cur.count + 1 });
  }
  return [...totals.entries()]
    .map(([label, v]) => ({ label, paise: v.paise, count: v.count }))
    .sort((a, b) => b.paise - a.paise);
}
