import { addCustomCategory, categoryNames, type CustomCategory } from '../categories';
import { spendBy } from '../spend';

const pet: CustomCategory = { id: 'c1', name: 'Pet food', type: 'expense' };
const bonus: CustomCategory = { id: 'c2', name: 'Bonus', type: 'income' };

describe('categoryNames', () => {
  it('lists built-in names first, then the user categories of that type', () => {
    expect(categoryNames('expense', [pet, bonus])).toEqual(['Food', 'Travel', 'EMI', 'Shopping', 'Others', 'Pet food']);
    expect(categoryNames('income', [pet, bonus])).toEqual(['Salary', 'Other income', 'Bonus']);
  });

  it('drops a custom name that matches a built-in one, ignoring case', () => {
    expect(categoryNames('expense', [{ id: 'x', name: ' food ', type: 'expense' }])).toEqual(['Food', 'Travel', 'EMI', 'Shopping', 'Others']);
  });
});

describe('addCustomCategory', () => {
  it('adds a new category with the given id', () => {
    const r = addCustomCategory([], { name: '  Pet food ', type: 'expense' }, 'n1');
    expect(r).toEqual({ ok: true, categories: [{ id: 'n1', name: 'Pet food', type: 'expense' }] });
  });

  it('refuses a blank name', () => {
    expect(addCustomCategory([], { name: '   ', type: 'expense' }, 'n1')).toEqual({
      ok: false,
      error: 'Give the category a name.',
    });
  });

  it('refuses a name already used by a built-in or a user category, ignoring case', () => {
    expect(addCustomCategory([], { name: 'travel', type: 'income' }, 'n1').ok).toBe(false);
    expect(addCustomCategory([pet], { name: 'PET FOOD', type: 'expense' }, 'n1').ok).toBe(false);
  });
});

describe('category spend breakdown', () => {
  it('totals expenses by category, largest first', () => {
    const lines = spendBy(
      [
        { category: 'Food', paise: 30000 },
        { category: 'Travel', paise: 90000 },
        { category: 'Food', paise: 20000 },
      ],
      (t) => t.category,
      (t) => t.paise,
    );
    expect(lines).toEqual([
      { label: 'Travel', paise: 90000, count: 1 },
      { label: 'Food', paise: 50000, count: 2 },
    ]);
  });
});
