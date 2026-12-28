/** Ported from the APK's category_classifier_test.dart. */
import { classifyMerchant } from '../categoryClassifier';
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from '@/ui/categoryCatalog';

describe('classifyMerchant', () => {
  it('matches merchants against the catalog', () => {
    expect(classifyMerchant('Swiggy Diners')?.id).toBe('food_drink');
    expect(classifyMerchant('NETFLIX C')?.id).toBe('entertainment');
    expect(classifyMerchant('Unknown Person')).toBeNull();
  });

  it('reads interest earned as income, and interest charged as finance', () => {
    expect(classifyMerchant('Interest Earned')?.id).toBe('interest');
    expect(classifyMerchant('Interest Earned', 'income')?.id).toBe('interest');
    expect(classifyMerchant('Interest Charged')?.id).toBe('finance');
  });

  it('rejects a match from the wrong direction', () => {
    // 'hra' sits inside "andHRA Pradesh", which would tag an expense with the income-only Salary category.
    expect(classifyMerchant('Andhra Pradesh Center', 'expense')).toBeNull();
    // Food & Drink is expense-only, so it cannot hold a refund.
    expect(classifyMerchant('Swiggy Refund', 'income')).toBeNull();
    // A match from the right direction still comes through.
    expect(classifyMerchant('Swiggy Diners', 'expense')?.id).toBe('food_drink');
  });

  it('keeps the id and the name of a match in step with the catalog', () => {
    const rows: [string, string, string][] = [
      ['Swiggy Diners', 'expense', 'food_drink'],
      ['Riyaz Ahmad', 'expense', 'other'],
      ['Interest Earned', 'income', 'interest'],
      ['Andhra Pradesh Center', 'expense', 'other'],
    ];
    for (const [merchant, type, expectedId] of rows) {
      const cat = classifyMerchant(merchant, type);
      const id = cat?.id ?? 'other';
      const name = cat?.name ?? 'Other';
      expect(id).toBe(expectedId);
      const pool = type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
      const catalogName = pool.find((c) => c.id === id)?.name ?? 'Other';
      expect(name).toBe(catalogName);
    }
  });
});
