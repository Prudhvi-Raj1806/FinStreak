import { applyBackup, BACKUP_COLUMNS, buildBackup, MAX_BACKUP_CHARS, parseBackup } from '../backup';
import { liveRows, streakRowId, streakToRow } from '../entities';
import { transactionToRow } from '../mapping';
import type { Txn } from '@/domain/activity';
import { EMPTY_STREAK } from '@/domain/streak';
import { createMemoryStore, type LocalStore } from '../store';

const specs = [
  { name: 'accounts', pk: 'id' },
  { name: 'transactions', pk: 'id' },
  { name: 'savings_sweeps', pk: 'key' },
  { name: 'streaks', pk: 'id' },
];

const ACC = '11111111-1111-4111-8111-111111111111';
const TXN = '22222222-2222-4222-8222-222222222222';
const TXN2 = '33333333-3333-4333-8333-333333333333';
const UID = 'user-1';
const STREAK = streakRowId(UID);
const NOW = new Date('2026-12-15T10:00:00Z');

function seeded(): LocalStore {
  const store = createMemoryStore();
  store.put('accounts', ACC, { id: ACC, name: 'Bank', balance_paise: 100000, updated_at: '2026-12-01T00:00:00Z', deleted_at: null }, false);
  store.put('transactions', TXN, { id: TXN, payee: 'Cafe', amount_paise: 250, deleted_at: null, updated_at: '2026-12-02T00:00:00Z' }, false);
  store.put('transactions', TXN2, { id: TXN2, payee: 'Old', amount_paise: 90, deleted_at: '2026-12-03T00:00:00Z' }, false);
  store.put('streaks', STREAK, { id: STREAK, current_streak: 4, deleted_at: null }, false);
  return store;
}

/** Builds a backup document by hand, for the validation tests. */
function doc(tables: Record<string, unknown>, extra: Record<string, unknown> = {}): string {
  return JSON.stringify({ format: 'finstreak-backup', version: 1, exportedAt: NOW.toISOString(), tables, ...extra });
}

describe('buildBackup', () => {
  it('exports only live rows, with only the columns the server accepts', () => {
    const store = seeded();
    store.put('transactions', TXN, { id: TXN, payee: 'Cafe', amount_paise: 250, deleted_at: null, local_only: 'x' }, false);

    const { text, counts } = buildBackup(store, specs, NOW);
    const parsed = JSON.parse(text);

    expect(parsed.format).toBe('finstreak-backup');
    expect(parsed.version).toBe(1);
    expect(parsed.exportedAt).toBe(NOW.toISOString());
    expect(counts).toEqual({ accounts: 1, transactions: 1, savings_sweeps: 0, streaks: 1 });
    expect(parsed.tables.transactions).toEqual([{ id: TXN, payee: 'Cafe', amount_paise: 250, deleted_at: null }]);
  });

  it('does not write the user id or any personal field into the file', () => {
    const { text } = buildBackup(seeded(), specs, NOW);
    expect(text).not.toContain(UID);
    expect(text).not.toContain('@');
  });
});

describe('parseBackup', () => {
  it('rejects text that is empty', () => {
    expect(parseBackup('   ', specs, STREAK)).toEqual({ ok: false, error: 'Choose a backup file or paste its contents first.' });
  });

  it('rejects text that is not JSON', () => {
    expect(parseBackup('hello', specs, STREAK)).toEqual({ ok: false, error: 'This is not a FinStreak backup file.' });
  });

  it('rejects a JSON file that is not a FinStreak backup', () => {
    const text = JSON.stringify({ format: 'something-else', version: 1, tables: {} });
    expect(parseBackup(text, specs, STREAK)).toEqual({ ok: false, error: 'This is not a FinStreak backup file.' });
  });

  it('rejects a backup from another version', () => {
    const result = parseBackup(doc({}, { version: 2 }), specs, STREAK);
    expect(result.ok).toBe(false);
  });

  it('rejects a file over the size limit before parsing it', () => {
    const big = 'x'.repeat(MAX_BACKUP_CHARS + 1);
    expect(parseBackup(big, specs, STREAK)).toEqual({ ok: false, error: 'This file is too large to restore.' });
  });

  it('rejects a backup with no rows that can be restored', () => {
    const text = doc({ transactions: [{ id: 'not-a-uuid', payee: 'x' }] });
    expect(parseBackup(text, specs, STREAK)).toEqual({ ok: false, error: 'No items in this file can be restored.' });
  });

  it('drops columns the server does not accept, so a push is never refused', () => {
    const text = doc({ transactions: [{ id: TXN, payee: 'Cafe', secret_column: 'x' }] });
    const result = parseBackup(text, specs, STREAK);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const row = result.backup.tables.transactions[0].row;
    expect(row).toEqual({ id: TXN, payee: 'Cafe', deleted_at: null });
  });

  it('skips rows with an invalid id, a deleted row, and a value the server would refuse', () => {
    const text = doc({
      transactions: [
        { id: TXN, payee: 'ok' },
        { id: 'not-a-uuid', payee: 'bad id' },
        { id: TXN2, payee: 'gone', deleted_at: '2026-12-01T00:00:00Z' },
        { id: ACC, payee: { nested: true } },
      ],
    });
    const result = parseBackup(text, specs, STREAK);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.backup.tables.transactions.map((r) => r.id)).toEqual([TXN]);
    expect(result.backup.skipped).toBe(3);
  });

  it('skips a streak row that belongs to another user', () => {
    const other = streakRowId('someone-else');
    const text = doc({ streaks: [{ id: other, current_streak: 99 }, { id: STREAK, current_streak: 4 }] });
    const result = parseBackup(text, specs, STREAK);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.backup.tables.streaks.map((r) => r.id)).toEqual([STREAK]);
  });

  it('accepts savings sweep keys, which are not UUIDs', () => {
    const text = doc({ savings_sweeps: [{ key: `ru_${ACC}_${TXN}`, amount_paise: 500 }] });
    const result = parseBackup(text, specs, STREAK);
    expect(result.ok).toBe(true);
  });

  it('ignores tables this app does not sync and counts their rows as skipped', () => {
    const text = doc({ transactions: [{ id: TXN }], unknown_table: [{ id: 'a' }, { id: 'b' }] });
    const result = parseBackup(text, specs, STREAK);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.backup.skipped).toBe(2);
  });
});

describe('restore round trip', () => {
  it('restores what was exported into an empty store', () => {
    const source = seeded();
    const { text } = buildBackup(source, specs, NOW);

    const target = createMemoryStore();
    const parsed = parseBackup(text, specs, STREAK);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    const written = applyBackup(target, parsed.backup, NOW);
    expect(written).toBe(3);
    expect(liveRows(target.rows('accounts')).map((r) => r.name)).toEqual(['Bank']);
    expect(liveRows(target.rows('transactions')).map((r) => r.id)).toEqual([TXN]);
    expect(liveRows(target.rows('streaks')).map((r) => r.current_streak)).toEqual([4]);
  });

  it('marks restored rows dirty so the next sync sends them', () => {
    const { text } = buildBackup(seeded(), specs, NOW);
    const target = createMemoryStore();
    const parsed = parseBackup(text, specs, STREAK);
    if (!parsed.ok) throw new Error('parse failed');
    applyBackup(target, parsed.backup, NOW);

    expect(target.dirtyRows('accounts').map((r) => r.id)).toEqual([ACC]);
    expect(target.dirtyRows('transactions').map((r) => r.id)).toEqual([TXN]);
    expect(target.get('accounts', ACC)?.row.updated_at).toBe(NOW.toISOString());
  });

  it('overwrites matching rows and keeps rows that are not in the file', () => {
    const target = createMemoryStore();
    target.put('transactions', TXN2, { id: TXN2, payee: 'Keep me', amount_paise: 1, deleted_at: null }, false);
    target.put('transactions', TXN, { id: TXN, payee: 'Old name', amount_paise: 1, deleted_at: null }, false);

    const text = doc({ transactions: [{ id: TXN, payee: 'New name', amount_paise: 250 }] });
    const parsed = parseBackup(text, specs, STREAK);
    if (!parsed.ok) throw new Error('parse failed');
    applyBackup(target, parsed.backup, NOW);

    const payees = Object.fromEntries(liveRows(target.rows('transactions')).map((r) => [r.id, r.payee]));
    expect(payees).toEqual({ [TXN]: 'New name', [TXN2]: 'Keep me' });
  });
});

describe('BACKUP_COLUMNS', () => {
  it('lists the primary key of every table that can be backed up', () => {
    const pks: Record<string, string> = { savings_sweeps: 'key', transaction_splits: 'transaction_id' };
    for (const [name, columns] of Object.entries(BACKUP_COLUMNS)) {
      expect(columns).toContain(pks[name] ?? 'id');
    }
  });
});

describe('backup columns', () => {
  it('cover every streak and transaction field the app writes', () => {
    const streakFields = Object.keys(streakToRow(STREAK, EMPTY_STREAK));
    expect(streakFields.filter((c) => !BACKUP_COLUMNS.streaks.includes(c))).toEqual([]);
    const txn: Txn = { id: STREAK, type: 'expense', amountPaise: 1, category: 'Other', payee: '', accountId: null, occurredOn: new Date() };
    expect(Object.keys(transactionToRow(txn, '')).filter((c) => !BACKUP_COLUMNS.transactions.includes(c))).toEqual([]);
  });
});
