import type { Txn } from '@/domain/activity';
import type { Account, AccountType } from '@/domain/accounts';
import type { ServerRow } from './store';

/*
 * Converts between the app's models and the server's rows. The server sends
 * bigint columns as strings, so amounts are read back with Number().
 */

export const ACCOUNTS = { name: 'accounts', pk: 'id' } as const;
export const TRANSACTIONS = { name: 'transactions', pk: 'id' } as const;

export function accountToRow(a: Account): ServerRow {
  return {
    id: a.id,
    name: a.name,
    type: a.type,
    balance_paise: a.openingPaise,
    currency: 'INR',
    bank_name: a.bankName ?? null,
    account_number: a.accountNumber ?? null,
  };
}

export function accountFromRow(row: ServerRow): Account {
  return {
    id: String(row.id),
    name: String(row.name),
    type: row.type as AccountType,
    openingPaise: Number(row.balance_paise),
    bankName: row.bank_name === null || row.bank_name === undefined ? null : String(row.bank_name),
    accountNumber: row.account_number === null || row.account_number === undefined ? null : String(row.account_number),
  };
}

/** `accountName` is stored with the row because the server requires it. */
export function transactionToRow(t: Txn, accountName: string): ServerRow {
  return {
    id: t.id,
    type: t.type,
    amount_paise: t.amountPaise,
    category_id: t.category,
    category_name: t.category,
    account_id: t.accountId,
    account_name: accountName,
    payee: t.payee,
    memo: t.memo ?? '',
    tag_id: t.tagId ?? null,
    transfer_ref: t.transferRef ?? null,
    source_email_id: t.sourceEmailId ?? null,
    upi_ref: t.upiRef ?? null,
    instrument_type: t.instrumentType ?? null,
    card_number: t.cardNumber ?? null,
    source: t.source ?? null,
    occurred_on: t.occurredOn.toISOString(),
    currency: 'INR',
    is_recurring: t.isRecurring ?? false,
  };
}

export function transactionFromRow(row: ServerRow): Txn {
  return {
    id: String(row.id),
    type: row.type as Txn['type'],
    amountPaise: Number(row.amount_paise),
    category: String(row.category_name),
    payee: String(row.payee ?? ''),
    accountId: row.account_id === null || row.account_id === undefined ? null : String(row.account_id),
    tagId: row.tag_id === null || row.tag_id === undefined ? null : String(row.tag_id),
    memo: String(row.memo ?? ''),
    transferRef: row.transfer_ref === null || row.transfer_ref === undefined ? null : String(row.transfer_ref),
    sourceEmailId: row.source_email_id === null || row.source_email_id === undefined ? null : String(row.source_email_id),
    upiRef: row.upi_ref === null || row.upi_ref === undefined ? null : String(row.upi_ref),
    instrumentType: row.instrument_type === null || row.instrument_type === undefined ? null : String(row.instrument_type),
    cardNumber: row.card_number === null || row.card_number === undefined ? null : String(row.card_number),
    source: row.source === null || row.source === undefined ? null : String(row.source),
    isRecurring: row.is_recurring === true,
    occurredOn: new Date(String(row.occurred_on)),
  };
}
