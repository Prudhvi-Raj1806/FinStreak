import type { LocalStore, ServerRow, Stored } from './store';

/** The part of the browser's localStorage this store uses. */
export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

interface Saved {
  tables: Record<string, [string, Stored][]>;
  cursors: Record<string, string>;
}

/**
 * The web sync store: the same rules as the memory store, saved to the
 * browser's localStorage after every write, so a reload keeps the ledger.
 * If saving fails (for example the quota is full), the data stays in memory
 * for the session and `saveFailed` is set.
 */
export function createWebStore(storage: KeyValueStorage, key: string): { store: LocalStore; saveFailed: () => boolean } {
  const tables = new Map<string, Map<string, Stored>>();
  const cursors = new Map<string, string>();
  let failed = false;

  const tableMap = (table: string) => {
    let t = tables.get(table);
    if (!t) {
      t = new Map();
      tables.set(table, t);
    }
    return t;
  };

  const save = () => {
    const saved: Saved = {
      tables: {},
      cursors: Object.fromEntries(cursors),
    };
    for (const [name, rows] of tables) saved.tables[name] = [...rows.entries()];
    try {
      storage.setItem(key, JSON.stringify(saved));
      failed = false;
    } catch {
      failed = true;
    }
  };

  // Load whatever was saved before. A damaged value is ignored, not fatal.
  try {
    const raw = storage.getItem(key);
    if (raw) {
      const saved = JSON.parse(raw) as Partial<Saved>;
      for (const [name, rows] of Object.entries(saved.tables ?? {})) {
        tables.set(name, new Map(rows));
      }
      for (const [name, iso] of Object.entries(saved.cursors ?? {})) cursors.set(name, iso);
    }
  } catch {
    tables.clear();
    cursors.clear();
  }

  const store: LocalStore = {
    get: (table, id) => tableMap(table).get(id),
    put: (table, id, row: ServerRow, dirty) => {
      tableMap(table).set(id, { row: { ...row }, dirty });
      save();
    },
    upsertLocal: (table, id, row, now) => {
      tableMap(table).set(id, { row: { ...row, updated_at: now.toISOString() }, dirty: true });
      save();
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
      save();
    },
    cursor: (table) => cursors.get(table),
    setCursor: (table, iso) => {
      cursors.set(table, iso);
      save();
    },
    rows: (table) => [...tableMap(table).values()].map((s) => ({ ...s.row })),
  };

  return { store, saveFailed: () => failed };
}
