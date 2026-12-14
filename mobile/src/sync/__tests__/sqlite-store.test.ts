import { createMemoryStore, type LocalStore } from '../store';
import { createSqliteStore, storeFileName, type SqlDb } from '../sqlite-store';

/** The part of Node's built-in SQLite used here. */
interface NodeStatement {
  run: (...params: unknown[]) => unknown;
  all: (...params: unknown[]) => unknown[];
  get: (...params: unknown[]) => unknown;
}
interface NodeDatabase {
  exec: (source: string) => void;
  prepare: (source: string) => NodeStatement;
}
// node:sqlite has no type declarations in this project, so it is loaded directly.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { DatabaseSync } = require('node:sqlite') as { DatabaseSync: new (path: string) => NodeDatabase };

/** Adapts Node's built-in SQLite to the calls the store makes, the same shape as expo-sqlite. */
function sqliteAdapter(): SqlDb {
  const db = new DatabaseSync(':memory:');
  return {
    execSync: (source) => db.exec(source),
    runSync: (source, params) => db.prepare(source).run(...params),
    getAllSync: (source, params) => db.prepare(source).all(...params) as never,
    getFirstSync: (source, params) => (db.prepare(source).get(...params) ?? null) as never,
  };
}

const now = new Date('2026-12-14T10:00:00.000Z');

/** Every store must behave the same way, so the same checks run against each one. */
const stores: [string, () => LocalStore][] = [
  ['memory', () => createMemoryStore()],
  ['sqlite', () => createSqliteStore(sqliteAdapter())],
];

describe.each(stores)('%s store', (_name, make) => {
  it('stores and reads back a row, with its dirty flag', () => {
    const s = make();
    s.put('accounts', 'a1', { id: 'a1', name: 'HDFC', balance_paise: 100, deleted_at: null }, false);
    expect(s.get('accounts', 'a1')).toEqual({ row: { id: 'a1', name: 'HDFC', balance_paise: 100, deleted_at: null }, dirty: false });
    expect(s.get('accounts', 'missing')).toBeUndefined();
  });

  it('marks local edits dirty with the current time, and lists them', () => {
    const s = make();
    s.upsertLocal('transactions', 't1', { id: 't1', amount_paise: 500 }, now);
    s.put('transactions', 't2', { id: 't2', amount_paise: 1, updated_at: '2026-12-01T00:00:00.000Z' }, false);
    expect(s.dirtyRows('transactions')).toEqual([{ id: 't1', row: { id: 't1', amount_paise: 500, updated_at: now.toISOString() } }]);
  });

  it('clears the dirty flag only for the rows it is told about', () => {
    const s = make();
    s.upsertLocal('transactions', 't1', { id: 't1' }, now);
    s.upsertLocal('transactions', 't2', { id: 't2' }, now);
    s.markClean('transactions', ['t1']);
    expect(s.dirtyRows('transactions').map((d) => d.id)).toEqual(['t2']);
    expect(s.get('transactions', 't1')?.dirty).toBe(false);
  });

  it('keeps tables apart, even with the same id', () => {
    const s = make();
    s.put('accounts', 'x', { id: 'x', kind: 'account' }, false);
    s.put('transactions', 'x', { id: 'x', kind: 'txn' }, false);
    expect(s.rows('accounts')).toEqual([{ id: 'x', kind: 'account' }]);
    expect(s.rows('transactions')).toEqual([{ id: 'x', kind: 'txn' }]);
  });

  it('stores the pull cursor per table', () => {
    const s = make();
    expect(s.cursor('transactions')).toBeUndefined();
    s.setCursor('transactions', '2026-12-14T10:00:00.000Z');
    s.setCursor('transactions', '2026-12-15T10:00:00.000Z');
    expect(s.cursor('transactions')).toBe('2026-12-15T10:00:00.000Z');
  });

  it('keeps null fields and numbers as they were written', () => {
    const s = make();
    s.put('transactions', 't1', { id: 't1', account_id: null, amount_paise: 4500, is_recurring: false, shared_with: ['me', 'f1'] }, false);
    expect(s.get('transactions', 't1')?.row).toEqual({ id: 't1', account_id: null, amount_paise: 4500, is_recurring: false, shared_with: ['me', 'f1'] });
  });

  it('clears more than 200 dirty rows in batches', () => {
    const s = make();
    const ids = Array.from({ length: 450 }, (_, i) => `t${i}`);
    for (const id of ids) s.upsertLocal('transactions', id, { id }, now);
    expect(s.dirtyRows('transactions')).toHaveLength(450);
    s.markClean('transactions', ids);
    expect(s.dirtyRows('transactions')).toHaveLength(0);
  });
});

describe('storeFileName', () => {
  it('keeps letters, digits, dashes and underscores, and replaces anything else', () => {
    expect(storeFileName('abc_DEF-123')).toBe('sync-abc_DEF-123.db');
    expect(storeFileName('a/b\\c d.e')).toBe('sync-a_b_c_d_e.db');
    expect(storeFileName('')).toBe('sync-anonymous.db');
  });
});

describe('sqlite store persistence', () => {
  it('reads back what an earlier store instance wrote to the same database', () => {
    const db = sqliteAdapter();
    createSqliteStore(db).upsertLocal('transactions', 't1', { id: 't1', payee: 'Cafe' }, now);
    const reopened = createSqliteStore(db);
    expect(reopened.dirtyRows('transactions')).toEqual([{ id: 't1', row: { id: 't1', payee: 'Cafe', updated_at: now.toISOString() } }]);
  });
});
