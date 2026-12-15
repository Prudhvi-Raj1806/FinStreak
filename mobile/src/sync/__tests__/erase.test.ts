import { markAllDeleted } from '../erase';
import { liveRows } from '../entities';
import { createMemoryStore } from '../store';

const specs = [
  { name: 'transactions', pk: 'id' },
  { name: 'savings_sweeps', pk: 'key' },
];

describe('markAllDeleted', () => {
  it('marks every live row deleted and dirty, so the deletion syncs', () => {
    const store = createMemoryStore();
    const now = new Date('2026-12-15T10:00:00Z');
    store.put('transactions', 't1', { id: 't1', payee: 'Food', deleted_at: null }, false);
    store.put('transactions', 't2', { id: 't2', payee: 'Rent', deleted_at: null }, false);
    store.put('savings_sweeps', 'k1', { key: 'k1', amount_paise: 500 }, false);

    expect(markAllDeleted(store, specs, now)).toBe(3);
    expect(liveRows(store.rows('transactions'))).toEqual([]);
    expect(liveRows(store.rows('savings_sweeps'))).toEqual([]);
    expect(store.dirtyRows('transactions').map((r) => r.id).sort()).toEqual(['t1', 't2']);
    expect(store.dirtyRows('savings_sweeps').map((r) => r.id)).toEqual(['k1']);
  });

  it('leaves rows that were already deleted alone', () => {
    const store = createMemoryStore();
    store.put('transactions', 't1', { id: 't1', deleted_at: '2026-12-01T00:00:00.000Z' }, false);
    expect(markAllDeleted(store, specs, new Date('2026-12-15T10:00:00Z'))).toBe(0);
    expect(store.dirtyRows('transactions')).toEqual([]);
  });

  it('does nothing on an empty store', () => {
    expect(markAllDeleted(createMemoryStore(), specs, new Date())).toBe(0);
  });
});
