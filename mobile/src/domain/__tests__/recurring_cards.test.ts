import type { Txn } from '../activity';
import { recurringCards, type RecurringBill } from '../recurring';

const bill = (id: string, name: string, day: number, active = true): RecurringBill => ({
  id, name, amountPaise: 100, frequency: 'monthly', nextDue: new Date(2026, 11, day), active,
});
const debit = (id: string, payee: string, extra: Partial<Txn> = {}): Txn => ({
  id, type: 'expense', amountPaise: 100, category: 'Bills', payee, accountId: 'a', occurredOn: new Date(2026, 11, 1), isRecurring: true, ...extra,
});

it('lists active bills soonest first, then imported auto-debits, each name once', () => {
  const cards = recurringCards(
    [bill('b1', 'Rent', 20), bill('b2', 'Netflix', 5), bill('b3', 'Gym', 1, false)],
    [debit('t1', 'NETFLIX'), debit('t2', 'Avanse'), debit('t3', 'Avanse'), debit('t4', 'Swiggy', { isRecurring: false }), debit('t5', 'Salary', { type: 'income' })],
    () => 'HDFC',
  );
  expect(cards.map((c) => c.name)).toEqual(['Netflix', 'Rent', 'Avanse']);
  expect(cards[2]).toMatchObject({ description: 'Recurring · HDFC', nextDue: null });
});
