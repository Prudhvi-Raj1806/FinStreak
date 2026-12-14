import { createWebStore, type KeyValueStorage } from '../web-store';

function fakeStorage(): KeyValueStorage & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      data.set(key, value);
    },
  };
}

describe('web sync store', () => {
  it('keeps rows and cursors across a reload', () => {
    const storage = fakeStorage();
    const first = createWebStore(storage, 'k').store;
    first.upsertLocal('budgets', 'b1', { id: 'b1', limit_paise: 5000 }, new Date('2026-12-15T10:00:00Z'));
    first.setCursor('budgets', '2026-12-15T10:00:00.000Z');

    const reloaded = createWebStore(storage, 'k').store;
    expect(reloaded.rows('budgets')).toEqual([{ id: 'b1', limit_paise: 5000, updated_at: '2026-12-15T10:00:00.000Z' }]);
    expect(reloaded.cursor('budgets')).toBe('2026-12-15T10:00:00.000Z');
    expect(reloaded.dirtyRows('budgets').map((r) => r.id)).toEqual(['b1']);
  });

  it('clears the dirty flag after a push and keeps it cleared after reload', () => {
    const storage = fakeStorage();
    const store = createWebStore(storage, 'k').store;
    store.upsertLocal('goals', 'g1', { id: 'g1' }, new Date('2026-12-15T10:00:00Z'));
    store.markClean('goals', ['g1']);
    const reloaded = createWebStore(storage, 'k').store;
    expect(reloaded.dirtyRows('goals')).toEqual([]);
  });

  it('ignores a damaged saved value instead of failing', () => {
    const storage = fakeStorage();
    storage.setItem('k', '{not json');
    const store = createWebStore(storage, 'k').store;
    expect(store.rows('budgets')).toEqual([]);
  });

  it('reports when saving fails', () => {
    const storage = fakeStorage();
    storage.setItem = () => {
      throw new Error('quota');
    };
    const created = createWebStore(storage, 'k');
    created.store.put('goals', 'g1', { id: 'g1' }, true);
    expect(created.saveFailed()).toBe(true);
    expect(created.store.rows('goals')).toEqual([{ id: 'g1' }]);
  });
});
