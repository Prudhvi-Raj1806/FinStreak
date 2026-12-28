/**
 * Transaction categories: the built-in ones plus any the user adds. Category
 * names are what transactions store, so renaming is not supported; a removed
 * custom category stops being offered but stays on old transactions.
 */

export type CategoryType = 'expense' | 'income';

export interface CustomCategory {
  id: string;
  name: string;
  type: CategoryType;
}

/** The Flutter app's built-in categories, in its order (category_picker_sheet.dart). */
export const BUILT_IN_CATEGORIES: Record<CategoryType, string[]> = {
  expense: [
    'Food & Drink', 'Groceries', 'Cafe', 'Transport', 'Bills', 'Entertainment', 'Health', 'Shopping',
    'Education', 'Utilities', 'Insurance', 'Finance', 'Travel', 'Other',
  ],
  income: [
    'Salary', 'Business', 'Investment', 'Sale', 'Gift', 'Rent', 'Freelance', 'Bonus', 'Dividend',
    'Refund', 'Interest', 'Opening Balance', 'Other',
  ],
};

const norm = (s: string) => s.trim().toLowerCase();

/** Built-in names first, then the user's own names of that type. Duplicates are dropped. */
export function categoryNames(type: CategoryType, custom: readonly CustomCategory[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const name of [...BUILT_IN_CATEGORIES[type], ...custom.filter((c) => c.type === type).map((c) => c.name)]) {
    if (!seen.has(norm(name))) {
      seen.add(norm(name));
      out.push(name);
    }
  }
  return out;
}

export type AddCategoryResult = { ok: true; categories: CustomCategory[] } | { ok: false; error: string };

/** Adds a category unless the name is blank or already used by a built-in or the user. */
export function addCustomCategory(
  custom: readonly CustomCategory[],
  draft: { name: string; type: CategoryType },
  newId: string,
): AddCategoryResult {
  const name = draft.name.trim();
  if (name === '') return { ok: false, error: 'Give the category a name.' };
  const taken = [...BUILT_IN_CATEGORIES.expense, ...BUILT_IN_CATEGORIES.income, ...custom.map((c) => c.name)];
  if (taken.some((t) => norm(t) === norm(name))) {
    return { ok: false, error: 'A category with this name already exists.' };
  }
  return { ok: true, categories: [...custom, { id: newId, name, type: draft.type }] };
}
