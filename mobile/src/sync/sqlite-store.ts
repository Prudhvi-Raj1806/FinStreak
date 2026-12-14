import type { LocalStore, ServerRow, Stored } from './store';

/**
 * The part of an expo-sqlite database this store uses. expo-sqlite's
 * SQLiteDatabase satisfies it directly; tests pass a SQLite adapter instead.
 */
export interface SqlDb {
  execSync(source: string): void;
  runSync(source: string, params: unknown[]): unknown;
  getAllSync<T>(source: string, params: unknown[]): T[];
  getFirstSync<T>(source: string, params: unknown[]): T | null;
}

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS sync_rows (
    tbl TEXT NOT NULL,
    id TEXT NOT NULL,
    row TEXT NOT NULL,
    dirty INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (tbl, id)
  );
  CREATE INDEX IF NOT EXISTS sync_rows_dirty ON sync_rows (tbl, dirty);
  CREATE TABLE IF NOT EXISTS sync_cursors (
    tbl TEXT PRIMARY KEY,
    cursor TEXT NOT NULL
  );
`;

/** Database file name for one user. Only letters, digits, dashes and underscores survive, so the name is always safe. */
export function storeFileName(uid: string): string {
  const safe = uid.replace(/[^a-zA-Z0-9_-]/g, '_') || 'anonymous';
  return `sync-${safe}.db`;
}

/** Keeps the sync store on the device's SQLite database, so it survives an app restart. */
export function createSqliteStore(db: SqlDb): LocalStore & { close: () => void } {
  db.execSync(SCHEMA);

  const read = (table: string, id: string): Stored | undefined => {
    const hit = db.getFirstSync<{ row: string; dirty: number }>(
      'SELECT row, dirty FROM sync_rows WHERE tbl = ? AND id = ?',
      [table, id],
    );
    if (!hit) return undefined;
    return { row: JSON.parse(hit.row) as ServerRow, dirty: hit.dirty === 1 };
  };

  const write = (table: string, id: string, row: ServerRow, dirty: boolean) => {
    db.runSync(
      'INSERT INTO sync_rows (tbl, id, row, dirty) VALUES (?, ?, ?, ?) ' +
        'ON CONFLICT (tbl, id) DO UPDATE SET row = excluded.row, dirty = excluded.dirty',
      [table, id, JSON.stringify(row), dirty ? 1 : 0],
    );
  };

  return {
    get: read,
    put: write,
    upsertLocal: (table, id, row, now) => {
      write(table, id, { ...row, updated_at: now.toISOString() }, true);
    },
    dirtyRows: (table) =>
      db
        .getAllSync<{ id: string; row: string }>('SELECT id, row FROM sync_rows WHERE tbl = ? AND dirty = 1', [table])
        .map((r) => ({ id: r.id, row: JSON.parse(r.row) as ServerRow })),
    markClean: (table, ids) => {
      // Chunked to stay well under SQLite's bound-parameter limit.
      for (let i = 0; i < ids.length; i += 200) {
        const batch = ids.slice(i, i + 200);
        const marks = batch.map(() => '?').join(', ');
        db.runSync(`UPDATE sync_rows SET dirty = 0 WHERE tbl = ? AND id IN (${marks})`, [table, ...batch]);
      }
    },
    cursor: (table) =>
      db.getFirstSync<{ cursor: string }>('SELECT cursor FROM sync_cursors WHERE tbl = ?', [table])?.cursor,
    setCursor: (table, iso) => {
      db.runSync(
        'INSERT INTO sync_cursors (tbl, cursor) VALUES (?, ?) ON CONFLICT (tbl) DO UPDATE SET cursor = excluded.cursor',
        [table, iso],
      );
    },
    rows: (table) =>
      db
        .getAllSync<{ row: string }>('SELECT row FROM sync_rows WHERE tbl = ?', [table])
        .map((r) => JSON.parse(r.row) as ServerRow),
    close: () => {
      // expo-sqlite closes through the database object; nothing extra is held here.
    },
  };
}
