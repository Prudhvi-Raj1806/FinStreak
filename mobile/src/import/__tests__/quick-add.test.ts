import { quickAddFromText } from '../quickAdd';
import type { Account } from '@/domain/accounts';

const ACCOUNTS: Account[] = [
  { id: 'hdfc-1', name: 'HDFC Bank XX0229', type: 'bank', openingPaise: 0, bankName: 'HDFC Bank', accountNumber: 'XX0229' },
  { id: 'cash', name: 'Wallet', type: 'cash', openingPaise: 0 },
];

describe('quickAddFromText', () => {
  it('fills the amount, type, merchant and category from a spend message', () => {
    const draft = quickAddFromText('Rs.250 spent at SWIGGY on 10-07-26', ACCOUNTS, new Date(2026, 6, 10));
    expect(draft).toMatchObject({ amount: 250, type: 'expense', merchant: 'SWIGGY', category: 'Food & Drink' });
  });

  it('links the account the text names', () => {
    const draft = quickAddFromText('Rs.250 debited from your HDFC account XX0229 towards SWIGGY', ACCOUNTS);
    expect(draft?.accountId).toBe('hdfc-1');
  });

  it('leaves the account empty when the text names no known bank', () => {
    const draft = quickAddFromText('Rs.250 spent at SWIGGY on 10-07-26', ACCOUNTS);
    expect(draft?.accountId).toBeNull();
  });

  it('returns null for text that holds no transaction', () => {
    expect(quickAddFromText('hello there', ACCOUNTS)).toBeNull();
    expect(quickAddFromText('   ', ACCOUNTS)).toBeNull();
  });
});
