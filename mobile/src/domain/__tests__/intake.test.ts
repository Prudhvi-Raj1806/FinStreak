/**
 * Ported from the APK's transaction_intake_test.dart (the planning and dedup cases).
 * The commit cases run through the ledger; these tests cover the same rules as pure functions.
 */
import type { ParsedTransaction } from '@/import/types';
import type { Txn } from '../activity';
import type { Account } from '../accounts';
import { buildImportMemo, findAccount, importDraft, planImport } from '../intake';

function parsed(p: Partial<ParsedTransaction> & { emailId: string }): ParsedTransaction {
  return {
    amount: 100,
    type: 'expense',
    merchant: 'Swiggy',
    date: new Date(2026, 0, 15),
    accountNumber: null,
    availableBalance: null,
    bankName: 'ICICI',
    ...p,
  };
}

function stored(p: Partial<Txn> & { id: string }): Txn {
  return {
    type: 'expense',
    amountPaise: 10000,
    category: 'Food',
    payee: 'Swiggy',
    accountId: null,
    occurredOn: new Date(2026, 0, 15),
    ...p,
  };
}

const NO_ACCOUNTS: Account[] = [];

describe('planImport', () => {
  it('treats a row whose source id is stored as a duplicate', () => {
    const plan = planImport([parsed({ emailId: 'sms1' })], [stored({ id: 'x', sourceEmailId: 'sms1' })], NO_ACCOUNTS);
    expect(plan.duplicates).toHaveLength(1);
    expect(plan.fresh).toHaveLength(0);
  });

  it('treats a row whose UPI ref is stored as a duplicate, across channels', () => {
    const plan = planImport(
      [parsed({ emailId: 'b', upiRef: 'R9' })],
      [stored({ id: 'x', sourceEmailId: 'a', upiRef: 'R9', amountPaise: 10000 })],
      NO_ACCOUNTS,
    );
    expect(plan.duplicates).toHaveLength(1);
  });

  it('keeps a charge and its refund that share a UPI ref, since direction and amount differ', () => {
    const charge = parsed({ emailId: 'c', upiRef: 'R7', type: 'expense', amount: 500 });
    const refund = parsed({ emailId: 'r', upiRef: 'R7', type: 'income', amount: 500 });
    const plan = planImport([charge, refund], [], NO_ACCOUNTS);
    expect(plan.fresh).toHaveLength(2);
    expect(plan.duplicates).toHaveLength(0);
  });

  it('skips an id-less, ref-less row that matches stored content', () => {
    const alert = parsed({ emailId: '', amount: 50, merchant: 'Cafe', date: new Date(2026, 1, 1) });
    const plan = planImport(
      [alert],
      [stored({ id: 'x', type: 'expense', amountPaise: 5000, payee: 'Cafe', occurredOn: new Date(2026, 1, 1) })],
      NO_ACCOUNTS,
    );
    expect(plan.duplicates).toHaveLength(1);
  });

  it('keeps two statement rows with identical content but distinct ids (the Axis case)', () => {
    const a = parsed({ emailId: 'axis-1', amount: 59940, merchant: 'VIDHYADHAR', date: new Date(2025, 11, 23) });
    const b = parsed({ emailId: 'axis-2', amount: 59940, merchant: 'VIDHYADHAR', date: new Date(2025, 11, 23) });
    const plan = planImport([a, b], [], NO_ACCOUNTS);
    expect(plan.fresh).toHaveLength(2);
  });

  it('collapses in-batch duplicates and reports the repeat without writing', () => {
    const plan = planImport(
      [parsed({ emailId: 'x', upiRef: 'DUP', amount: 10 }), parsed({ emailId: 'y', upiRef: 'DUP', amount: 10 })],
      [],
      NO_ACCOUNTS,
    );
    expect(plan.fresh).toHaveLength(1);
    expect(plan.duplicates).toHaveLength(1);
  });

  it('splits fresh from duplicates and reports an account that does not exist yet', () => {
    const plan = planImport(
      [
        parsed({ emailId: 'old', upiRef: 'R1' }),
        parsed({ emailId: 'new', upiRef: 'R2', bankName: 'HDFC', accountNumber: 'XX0229' }),
      ],
      [stored({ id: 'x', sourceEmailId: 'old', upiRef: 'R1' })],
      NO_ACCOUNTS,
    );
    expect(plan.duplicates).toHaveLength(1);
    expect(plan.fresh).toHaveLength(1);
    expect(plan.newAccounts).toEqual([{ bankName: 'HDFC', accountNumber: 'XX0229', accountType: 'bank' }]);
  });

  it('does not report an account that is already stored', () => {
    const accounts: Account[] = [
      { id: 'a1', name: 'HDFC XX0229', type: 'bank', openingPaise: 0, bankName: 'HDFC', accountNumber: 'XX0229' },
    ];
    const plan = planImport([parsed({ emailId: 'e1', bankName: 'HDFC', accountNumber: 'XX0229' })], [], accounts);
    expect(plan.newAccounts).toHaveLength(0);
  });
});

describe('findAccount', () => {
  const accounts: Account[] = [
    { id: 'a1', name: 'Axis Bank XX4394', type: 'bank', openingPaise: 0, bankName: 'Axis', accountNumber: 'XX4394' },
  ];

  it('matches on bank and account number', () => {
    expect(findAccount(accounts, 'Axis', 'XX4394')?.id).toBe('a1');
  });

  it('matches when the stored bank name contains the parsed one', () => {
    const longer: Account[] = [{ id: 'a2', name: 'Axis Bank XX4394', type: 'bank', openingPaise: 0, bankName: 'Axis Bank', accountNumber: 'XX4394' }];
    expect(findAccount(longer, 'Axis', 'xx4394')?.id).toBe('a2');
  });

  it('does not match when the parsed bank name is longer than the stored one', () => {
    expect(findAccount(accounts, 'axis bank', 'xx4394')).toBeNull();
  });

  it('returns null for another number or no number', () => {
    expect(findAccount(accounts, 'Axis', 'XX9999')).toBeNull();
    expect(findAccount(accounts, 'Axis', null)).toBeNull();
  });
});

describe('importDraft and memo', () => {
  it('keeps the ref, VPA and parser note in the memo, and the card number in its own field', () => {
    const t = parsed({ emailId: 'e1', upiRef: 'R1', upiVpa: 'me@upi', memo: 'UPI: 886806593189', accountNumber: 'XX1157' });
    const memo = buildImportMemo(t, 'email');
    expect(memo).toContain('Ref: R1');
    expect(memo).toContain('me@upi');
    expect(memo).toContain('UPI: 886806593189');
    const draft = importDraft(t, 'email', 'a1');
    expect(draft.cardNumber).toBe('XX1157');
    expect(draft.source).toBe('email');
    expect(draft.amountPaise).toBe(10000);
  });

  it('falls back to "Imported from <channel>" when there is nothing to keep', () => {
    expect(buildImportMemo(parsed({ emailId: 'e' }), 'statement')).toBe('Imported from statement');
  });

  it('uses Other as the category when neither the classifier nor the parser has one', () => {
    expect(importDraft(parsed({ emailId: 'e', merchant: 'Riyaz Ahmad', category: null }), 'statement', null).category).toBe('Other');
  });

  it('takes the category from the merchant classifier, over the parser category', () => {
    const draft = importDraft(parsed({ emailId: 'e', merchant: 'Swiggy Diners', category: 'Transfer' }), 'statement', null);
    expect(draft.category).toBe('Food & Drink');
  });
});
