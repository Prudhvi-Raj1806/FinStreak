/**
 * Local copy of the synced tables on the device. Rows are kept in the server's
 * shape (snake_case columns). A row marked dirty has changes that have not yet
 * been pushed to the server.
 *
 * This is an in-memory implementation. The device store will be an expo-sqlite
 * implementation of the same interface, so the sync engine does not change.
 */

export type ServerRow = Record<string, unknown>;

export interface Stored {
  row: ServerRow;
  dirty: boolean;
}

export interface LocalStore {
  get(table: string, id: string): Stored | undefined;
  /** Stores a row as it came from the server, or as a clean local copy. */
  put(table: string, id: string, row: ServerRow, dirty: boolean): void;
  /** Stores a local edit. Stamps updated_at with the current time and marks the row dirty. */
  upsertLocal(table: string, id: string, row: ServerRow, now: Date): void;
  dirtyRows(table: string): { id: string; row: ServerRow }[];
  markClean(table: string, ids: string[]): void;
  /** Newest updated_at already pulled for this table, as ISO text. */
  cursor(table: string): string | undefined;
  setCursor(table: string, iso: string): void;
  rows(table: string): ServerRow[];
}

export function createMemoryStore(): LocalStore {
  const tables = new Map<string, Map<string, Stored>>();
  const cursors = new Map<string, string>();

  const tableMap = (table: string) => {
    let t = tables.get(table);
    if (!t) {
      t = new Map();
      tables.set(table, t);
    }
    return t;
  };

  return {
    get: (table, id) => tableMap(table).get(id),
    put: (table, id, row, dirty) => {
      tableMap(table).set(id, { row: { ...row }, dirty });
    },
    upsertLocal: (table, id, row, now) => {
      tableMap(table).set(id, { row: { ...row, updated_at: now.toISOString() }, dirty: true });
    },
    dirtyRows: (table) =>
      [...tableMap(table).entries()]
        .filter(([, s]) => s.dirty)
        .map(([id, s]) => ({ id, row: { ...s.row } })),
    markClean: (table, ids) => {
      const t = tableMap(table);
      for (const id of ids) {
        const s = t.get(id);
        if (s) t.set(id, { ...s, dirty: false });
      }
    },
    cursor: (table) => cursors.get(table),
    setCursor: (table, iso) => {
      cursors.set(table, iso);
    },
    rows: (table) => [...tableMap(table).values()].map((s) => ({ ...s.row })),
  };
}
