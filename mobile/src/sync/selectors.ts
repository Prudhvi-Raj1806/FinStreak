import type { Txn } from '@/domain/activity';
import type { Account } from '@/domain/accounts';
import { accountFromRow, transactionFromRow } from './mapping';
import type { LocalStore } from './store';

/** Accounts the device holds, without the ones marked deleted. */
export function accountsFromStore(store: LocalStore): Account[] {
  return store
    .rows('accounts')
    .filter((r) => r.deleted_at === null || r.deleted_at === undefined)
    .map(accountFromRow);
}

/** Transactions the device holds, without the ones marked deleted. */
export function transactionsFromStore(store: LocalStore): Txn[] {
  return store
    .rows('transactions')
    .filter((r) => r.deleted_at === null || r.deleted_at === undefined)
    .map(transactionFromRow)
    .sort((a, b) => b.occurredOn.getTime() - a.occurredOn.getTime());
}
