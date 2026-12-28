/**
 * The Flutter app's built-in categories (category_picker_sheet.dart): the name,
 * icon and colours for each one, used on the Insights list and transaction rows.
 * Icon names are Material Icons names. Generated from the Flutter source.
 */
export interface CategoryStyle {
  id: string;
  name: string;
  icon: string;
  bg: string;
  fg: string;
}

export const EXPENSE_CATEGORIES: CategoryStyle[] = [
  { id: 'food_drink', name: 'Food & Drink', icon: 'restaurant', bg: '#FFF0E6', fg: '#F97316' },
  { id: 'groceries', name: 'Groceries', icon: 'shopping-cart', bg: '#E6FAF2', fg: '#10B981' },
  { id: 'cafe', name: 'Cafe', icon: 'coffee', bg: '#FAF0E6', fg: '#D97706' },
  { id: 'transport', name: 'Transport', icon: 'directions-car', bg: '#E6F0FF', fg: '#3B82F6' },
  { id: 'bills', name: 'Bills', icon: 'receipt-long', bg: '#EEF2FF', fg: '#6366F1' },
  { id: 'entertainment', name: 'Entertainment', icon: 'movie', bg: '#F5F3FF', fg: '#7C3AED' },
  { id: 'health', name: 'Health', icon: 'favorite', bg: '#FFF0F0', fg: '#EF4444' },
  { id: 'shopping', name: 'Shopping', icon: 'shopping-bag', bg: '#CCFBF1', fg: '#14B8A6' },
  { id: 'education', name: 'Education', icon: 'school', bg: '#EEF2FF', fg: '#6366F1' },
  { id: 'utilities', name: 'Utilities', icon: 'bolt', bg: '#FFFBE6', fg: '#EAB308' },
  { id: 'insurance', name: 'Insurance', icon: 'shield', bg: '#E6FAF2', fg: '#059669' },
  { id: 'finance', name: 'Finance', icon: 'savings', bg: '#EEF2FF', fg: '#4F46E5' },
  { id: 'travel', name: 'Travel', icon: 'flight', bg: '#E6F0FF', fg: '#3B82F6' },
  { id: 'other', name: 'Other', icon: 'more-horiz', bg: '#F3F4F6', fg: '#6B7280' },
];

export const INCOME_CATEGORIES: CategoryStyle[] = [
  { id: 'salary', name: 'Salary', icon: 'account-balance', bg: '#FFFBE6', fg: '#EAB308' },
  { id: 'business', name: 'Business', icon: 'business-center', bg: '#F5F3FF', fg: '#7C3AED' },
  { id: 'investment', name: 'Investment', icon: 'trending-up', bg: '#E6F0FF', fg: '#3B82F6' },
  { id: 'sale', name: 'Sale', icon: 'sell', bg: '#F5F3FF', fg: '#8B5CF6' },
  { id: 'gift', name: 'Gift', icon: 'card-giftcard', bg: '#E6FAF2', fg: '#10B981' },
  { id: 'rent_income', name: 'Rent', icon: 'home', bg: '#FFF0F0', fg: '#EF4444' },
  { id: 'freelance', name: 'Freelance', icon: 'laptop', bg: '#E6F0FF', fg: '#3B82F6' },
  { id: 'bonus', name: 'Bonus', icon: 'stars', bg: '#FFFBE6', fg: '#D97706' },
  { id: 'dividend', name: 'Dividend', icon: 'bar-chart', bg: '#E6FAF2', fg: '#10B981' },
  { id: 'refund', name: 'Refund', icon: 'replay', bg: '#EEF2FF', fg: '#6366F1' },
  { id: 'interest', name: 'Interest', icon: 'percent', bg: '#CCFBF1', fg: '#14B8A6' },
  { id: 'opening_balance', name: 'Opening Balance', icon: 'account-balance-wallet', bg: '#E6FAF2', fg: '#2E7D32' },
  { id: 'income_other', name: 'Other', icon: 'more-horiz', bg: '#F3F4F6', fg: '#6B7280' },
];

const ALL: CategoryStyle[] = [...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES];
const UNKNOWN: CategoryStyle = { id: 'other', name: 'Other', icon: 'more-horiz', bg: '#F3F4F6', fg: '#6B7280' };

/** The colours and icon for a category, matched by name. Unknown names (the user's own) get a neutral style. */
export function categoryStyleFor(name: string): CategoryStyle {
  const key = name.trim().toLowerCase();
  return ALL.find((c) => c.name.toLowerCase() === key) ?? UNKNOWN;
}
