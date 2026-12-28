import { EXPENSE_CATEGORIES, INCOME_CATEGORIES, type CategoryStyle } from '@/ui/categoryCatalog';
import { MERCHANT_RULES } from './merchantRules';

/**
 * Offline merchant → category matcher. Ported from category_classifier.dart.
 * It maps a merchant name to a catalog entry, so the name, icon and colour line
 * up, with no network call. Keywords match as substrings, and the first match wins.
 */

const ALL_BY_ID = new Map<string, CategoryStyle>(
  [...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES].map((c) => [c.id, c]),
);

function poolFor(type: string): readonly CategoryStyle[] {
  return type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
}

function itemForId(id: string): CategoryStyle {
  return ALL_BY_ID.get(id) ?? (ALL_BY_ID.get('other') as CategoryStyle);
}

/**
 * The catalog category for [merchant], or null when nothing matches. Pass [type]
 * to reject a match from the wrong pool. Keywords are loose, so an expense can
 * otherwise land on an income-only category, and the caller keeps its own default.
 */
export function classifyMerchant(merchant: string | null | undefined, type?: string): CategoryStyle | null {
  const m = (merchant ?? '').toLowerCase().trim();
  if (m === '') return null;
  for (const [keyword, id] of MERCHANT_RULES) {
    if (!m.includes(keyword)) continue;
    const item = itemForId(id);
    if (type !== undefined && !poolFor(type).some((c) => c.id === item.id)) {
      return null; // matched, but this direction cannot hold that category
    }
    return item;
  }
  return null;
}
