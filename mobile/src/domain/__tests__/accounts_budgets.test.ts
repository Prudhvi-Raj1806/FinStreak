import { accountsState, upsertAccount, type Account } from '../accounts';
import { budgetsForMonth, shiftMonth, upsertBudget, type Budget } from '../budgets';
import type { Txn } from '../activity';

const txn = (over: Partial<Txn> & Pick<Txn, 'id'>): Txn => ({
  type: 'expense',
  amountPaise: 10000,
  category: 'Food',
  payee: 'Cafe',
  accountId: null,
  occurredOn: new Date(2026, 5, 10),
  ...over,
});

const cash: Account = { id: 'c', name: 'Wallet', type: 'cash', openingPaise: 50000 };
const bank: Account = { id: 'b', name: 'HDFC', type: 'bank', openingPaise: 1000000 };
const card: Account = { id: 'k', name: 'Amex', type: 'credit_card', openingPaise: 20000 };

describe('accountsState', () => {
  it('uses the opening balance when nothing is linked', () => {
    const s = accountsState([bank], []);
    expect(s.accounts[0].currentPaise).toBe(1000000);
    expect(s.assetsPaise).toBe(1000000);
    expect(s.totalPaise).toBe(1000000);
  });

  it('subtracts expenses and adds income for bank and cash', () => {
    const txns = [
      txn({ id: '1', accountId: 'b', amountPaise: 25000 }),
      txn({ id: '2', accountId: 'b', type: 'income', amountPaise: 100000 }),
    ];
    const s = accountsState([bank], txns);
    expect(s.accounts[0].currentPaise).toBe(1000000 - 25000 + 100000);
    expect(s.accounts[0].totalExpensePaise).toBe(25000);
  });

  it('treats a credit card balance as money owed', () => {
    const txns = [
      txn({ id: '1', accountId: 'k', amountPaise: 5000 }),
      txn({ id: '2', accountId: 'k', type: 'income', amountPaise: 2000 }),
    ];
    const s = accountsState([card], txns);
    expect(s.accounts[0].currentPaise).toBe(20000 + 5000 - 2000);
    expect(s.liabilitiesPaise).toBe(23000);
    expect(s.assetsPaise).toBe(0);
    expect(s.totalPaise).toBe(-23000);
  });

  it('totals assets, liabilities and net, and lists cash, bank, then card', () => {
    const s = accountsState([card, bank, cash], []);
    expect(s.accounts.map((a) => a.account.type)).toEqual(['cash', 'bank', 'credit_card']);
    expect(s.assetsPaise).toBe(50000 + 1000000);
    expect(s.liabilitiesPaise).toBe(20000);
    expect(s.totalPaise).toBe(1050000 - 20000);
  });

  it('ignores transactions linked to an unknown account but still counts them as spend', () => {
    const s = accountsState([bank], [txn({ id: '1', accountId: 'missing', amountPaise: 7000 })]);
    expect(s.accounts[0].currentPaise).toBe(1000000);
    expect(s.totalExpensePaise).toBe(7000);
  });
});

describe('upsertAccount', () => {
  it('adds a new account', () => {
    const r = upsertAccount([cash], { name: 'SBI', type: 'bank', openingPaise: 500 }, 'new');
    expect(r.merged).toBe(false);
    expect(r.accounts).toHaveLength(2);
    expect(r.accounts[1]).toEqual({ id: 'new', name: 'SBI', type: 'bank', openingPaise: 500 });
  });

  it('tops up an existing account with the same name and type, ignoring case', () => {
    const r = upsertAccount([bank], { name: '  hdfc ', type: 'bank', openingPaise: 5000 }, 'new');
    expect(r.merged).toBe(true);
    expect(r.accounts).toHaveLength(1);
    expect(r.accounts[0].openingPaise).toBe(1005000);
  });

  it('does not merge when the type differs', () => {
    const r = upsertAccount([bank], { name: 'HDFC', type: 'credit_card', openingPaise: 100 }, 'new');
    expect(r.merged).toBe(false);
    expect(r.accounts).toHaveLength(2);
  });
});

const budgetJune: Budget = { id: 'b1', categoryName: 'Food', limitPaise: 500000, year: 2026, month: 6 };

describe('budgetsForMonth', () => {
  it('counts only expenses in the chosen month against the category', () => {
    const txns = [
      txn({ id: '1', category: 'Food', amountPaise: 120000, occurredOn: new Date(2026, 5, 2) }),
      txn({ id: '2', category: 'Food', amountPaise: 80000, occurredOn: new Date(2026, 4, 30) }),
      txn({ id: '3', category: 'Food', type: 'income', amountPaise: 999999, occurredOn: new Date(2026, 5, 3) }),
      txn({ id: '4', category: 'Travel', amountPaise: 30000, occurredOn: new Date(2026, 5, 4) }),
    ];
    const s = budgetsForMonth([budgetJune], txns, 2026, 6);
    expect(s.budgets).toHaveLength(1);
    expect(s.budgets[0].spentPaise).toBe(120000);
    expect(s.budgets[0].remainingPaise).toBe(380000);
    expect(s.budgets[0].progress).toBeCloseTo(0.24);
    expect(s.budgets[0].isOver).toBe(false);
  });

  it('caps progress at 1 and flags when spend goes over the limit', () => {
    const txns = [txn({ id: '1', category: 'Food', amountPaise: 600000, occurredOn: new Date(2026, 5, 2) })];
    const s = budgetsForMonth([budgetJune], txns, 2026, 6);
    expect(s.budgets[0].progress).toBe(1);
    expect(s.budgets[0].isOver).toBe(true);
    expect(s.budgets[0].remainingPaise).toBe(-100000);
  });

  it('shows only budgets for the chosen month and totals them', () => {
    const july: Budget = { id: 'b2', categoryName: 'Food', limitPaise: 200000, year: 2026, month: 7 };
    const s = budgetsForMonth([budgetJune, july], [], 2026, 6);
    expect(s.budgets.map((b) => b.budget.id)).toEqual(['b1']);
    expect(s.totalLimitPaise).toBe(500000);
    expect(s.totalSpentPaise).toBe(0);
  });

  it('gives zero progress for a zero limit', () => {
    const zero: Budget = { ...budgetJune, limitPaise: 0 };
    const s = budgetsForMonth([zero], [], 2026, 6);
    expect(s.budgets[0].progress).toBe(0);
  });
});

describe('upsertBudget', () => {
  it('adds a budget for a new category and month', () => {
    const next = upsertBudget([budgetJune], { categoryName: 'Travel', limitPaise: 100, year: 2026, month: 6 }, 'n');
    expect(next).toHaveLength(2);
    expect(next[1].id).toBe('n');
  });

  it('replaces the limit when the category and month already exist', () => {
    const next = upsertBudget([budgetJune], { categoryName: 'food', limitPaise: 700000, year: 2026, month: 6 }, 'n');
    expect(next).toHaveLength(1);
    expect(next[0]).toEqual({ ...budgetJune, limitPaise: 700000 });
  });

  it('keeps the same category in a different month separate', () => {
    const next = upsertBudget([budgetJune], { categoryName: 'Food', limitPaise: 1, year: 2026, month: 7 }, 'n');
    expect(next).toHaveLength(2);
  });
});

describe('shiftMonth', () => {
  it('moves forward and back across year boundaries', () => {
    expect(shiftMonth(2026, 12, 1)).toEqual({ year: 2027, month: 1 });
    expect(shiftMonth(2026, 1, -1)).toEqual({ year: 2025, month: 12 });
    expect(shiftMonth(2026, 6, 0)).toEqual({ year: 2026, month: 6 });
  });
});
