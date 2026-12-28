import { canSync, describeSync } from '../status';
import { accountsFromStore, transactionsFromStore } from '../selectors';
import { accountToRow, transactionToRow } from '../mapping';
import { createMemoryStore } from '../store';

const now = new Date('2026-12-14T12:00:00.000Z');

describe('canSync', () => {
  it('needs both a configured API and a signed-in user', () => {
    expect(canSync({ apiConfigured: true, signedIn: true })).toBe(true);
    expect(canSync({ apiConfigured: false, signedIn: true })).toBe(false);
    expect(canSync({ apiConfigured: true, signedIn: false })).toBe(false);
  });
});

describe('describeSync', () => {
  it('says what state the sync is in', () => {
    expect(describeSync('off', null, null, now)).toBe('Sync is not set up in this build.');
    expect(describeSync('syncing', null, null, now)).toBe('Syncing…');
    expect(describeSync('idle', null, null, now)).toBe('Not synced yet.');
  });

  it('describes how long ago the last sync was', () => {
    expect(describeSync('idle', new Date('2026-12-14T11:59:30.000Z'), null, now)).toBe('Synced just now.');
    expect(describeSync('idle', new Date('2026-12-14T11:30:00.000Z'), null, now)).toBe('Synced 30 min ago.');
    expect(describeSync('idle', new Date('2026-12-14T09:00:00.000Z'), null, now)).toBe('Synced 3 h ago.');
  });

  it('explains errors, and asks for a sign-in when the token was rejected', () => {
    expect(describeSync('error', null, 'Sign in required', now)).toBe('Sign in again to sync.');
    expect(describeSync('error', null, 'HTTP 500', now)).toBe('Sync failed: HTTP 500');
    expect(describeSync('error', null, null, now)).toBe('Sync failed. Try again.');
  });
});

describe('selectors over the sync store', () => {
  it('reads accounts and transactions back as app models, skipping deleted rows', () => {
    const store = createMemoryStore();
    store.put('accounts', 'a1', { ...accountToRow({ id: 'a1', name: 'HDFC', type: 'bank', openingPaise: 100 }), balance_paise: '100', deleted_at: null }, false);
    store.put('accounts', 'a2', { ...accountToRow({ id: 'a2', name: 'Old', type: 'cash', openingPaise: 0 }), deleted_at: '2026-12-01T00:00:00Z' }, false);
    expect(accountsFromStore(store)).toEqual([
      { id: 'a1', name: 'HDFC', type: 'bank', openingPaise: 100, bankName: null, accountNumber: null },
    ]);

    const early = transactionToRow(
      { id: 't1', type: 'expense', amountPaise: 500, category: 'Food', payee: 'Cafe', accountId: 'a1', tagId: null, occurredOn: new Date('2026-12-10T00:00:00Z') },
      'HDFC',
    );
    const late = transactionToRow(
      { id: 't2', type: 'income', amountPaise: 900, category: 'Salary', payee: 'ACME', accountId: 'a1', tagId: null, occurredOn: new Date('2026-12-12T00:00:00Z') },
      'HDFC',
    );
    store.put('transactions', 't1', { ...early, amount_paise: '500', deleted_at: null }, false);
    store.put('transactions', 't2', { ...late, amount_paise: '900', deleted_at: null }, false);
    expect(transactionsFromStore(store).map((t) => t.id)).toEqual(['t2', 't1']);
  });
});
