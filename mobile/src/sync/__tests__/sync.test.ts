import { pullTable, pushTable, syncTables, type Transport } from '../engine';
import { createMemoryStore, type LocalStore, type ServerRow } from '../store';
import { newUuid } from '../ids';
import { accountFromRow, accountToRow, transactionFromRow, transactionToRow } from '../mapping';

const SPEC = { name: 'transactions', pk: 'id' };
const PAGE = 500;

/** Behaves like the website's sync routes: last write wins, strict `>` on pull, ordered by updated_at then id. */
class FakeServer implements Transport {
  rows = new Map<string, Map<string, ServerRow>>();
  failNextPush = false;
  pushes = 0;

  private table(name: string) {
    let t = this.rows.get(name);
    if (!t) {
      t = new Map();
      this.rows.set(name, t);
    }
    return t;
  }

  async push(table: string, rows: ServerRow[]) {
    if (this.failNextPush) {
      this.failNextPush = false;
      throw new Error('network down');
    }
    this.pushes++;
    const t = this.table(table);
    for (const row of rows) {
      const id = String(row.id);
      const existing = t.get(id);
      if (!existing || Date.parse(String(existing.updated_at)) <= Date.parse(String(row.updated_at))) {
        t.set(id, { ...row });
      }
    }
    return { accepted: rows.length };
  }

  async pull(table: string, since: string) {
    const all = [...this.table(table).values()]
      .filter((r) => Date.parse(String(r.updated_at)) > Date.parse(since))
      .sort((a, b) => {
        const d = Date.parse(String(a.updated_at)) - Date.parse(String(b.updated_at));
        return d !== 0 ? d : String(a.id).localeCompare(String(b.id));
      });
    return { rows: all.slice(0, PAGE).map((r) => ({ ...r })), hasMore: all.length > PAGE };
  }

  serverRow(id: string, table = 'transactions') {
    return this.table(table).get(id);
  }
}

const at = (iso: string) => new Date(iso);
const txn = (id: string, amount: number, when: string) => ({
  id,
  type: 'expense' as const,
  amountPaise: amount,
  category: 'Food',
  payee: 'Cafe',
  accountId: null,
  tagId: null,
  occurredOn: at(when),
});

function device(server: FakeServer) {
  const store: LocalStore = createMemoryStore();
  return {
    store,
    sync: () => syncTables(store, server, [SPEC]),
  };
}

describe('pushing', () => {
  it('sends dirty rows once and marks them clean', async () => {
    const server = new FakeServer();
    const a = device(server);
    a.store.upsertLocal('transactions', 'u1', transactionToRow(txn('u1', 500, '2026-12-14T10:00:00Z'), 'Wallet'), at('2026-12-14T10:00:00Z'));

    expect(await pushTable(a.store, server, SPEC)).toBe(1);
    expect(a.store.dirtyRows('transactions')).toEqual([]);
    expect(await pushTable(a.store, server, SPEC)).toBe(0);
    expect(server.pushes).toBe(1);
    expect(server.serverRow('u1')?.amount_paise).toBe(500);
  });

  it('keeps rows dirty when the push fails, so they go next time', async () => {
    const server = new FakeServer();
    const a = device(server);
    a.store.upsertLocal('transactions', 'u1', transactionToRow(txn('u1', 500, '2026-12-14T10:00:00Z'), 'Wallet'), at('2026-12-14T10:00:00Z'));
    server.failNextPush = true;

    await expect(pushTable(a.store, server, SPEC)).rejects.toThrow('network down');
    expect(a.store.dirtyRows('transactions')).toHaveLength(1);
    expect(await pushTable(a.store, server, SPEC)).toBe(1);
  });
});

describe('pulling', () => {
  it('brings in a row another device pushed', async () => {
    const server = new FakeServer();
    const phone = device(server);
    const laptop = device(server);
    phone.store.upsertLocal('transactions', 'u1', transactionToRow(txn('u1', 800, '2026-12-14T10:00:00Z'), 'Wallet'), at('2026-12-14T10:00:00Z'));
    await phone.sync();

    await laptop.sync();
    expect(laptop.store.get('transactions', 'u1')?.dirty).toBe(false);
    expect(transactionFromRow(laptop.store.get('transactions', 'u1')!.row).amountPaise).toBe(800);
  });

  it('keeps the newer local edit over an older server row, then pushes it', async () => {
    const server = new FakeServer();
    const a = device(server);
    await server.push('transactions', [{ ...transactionToRow(txn('u1', 100, '2026-12-14T10:00:00Z'), 'Wallet'), updated_at: '2026-12-14T10:00:00.000Z' }]);
    await a.sync();
    a.store.upsertLocal('transactions', 'u1', transactionToRow(txn('u1', 900, '2026-12-14T10:00:00Z'), 'Wallet'), at('2026-12-15T10:00:00Z'));

    await pullTable(a.store, server, SPEC);
    expect(a.store.get('transactions', 'u1')?.row.amount_paise).toBe(900);
    expect(a.store.get('transactions', 'u1')?.dirty).toBe(true);
    await a.sync();
    expect(server.serverRow('u1')?.amount_paise).toBe(900);
  });

  it('lets a newer server row replace an older unpushed local edit', async () => {
    const server = new FakeServer();
    const a = device(server);
    a.store.upsertLocal('transactions', 'u1', transactionToRow(txn('u1', 100, '2026-12-14T10:00:00Z'), 'Wallet'), at('2026-12-14T10:00:00Z'));
    // Another device, later in time, changes the same row and pushes first.
    await server.push('transactions', [{ ...transactionToRow(txn('u1', 700, '2026-12-14T10:00:00Z'), 'Wallet'), updated_at: '2026-12-16T10:00:00.000Z' }]);

    await pullTable(a.store, server, SPEC);
    expect(a.store.get('transactions', 'u1')?.row.amount_paise).toBe(700);
    expect(a.store.get('transactions', 'u1')?.dirty).toBe(false);
  });

  it('reads every page when there are more rows than one page holds', async () => {
    const server = new FakeServer();
    const a = device(server);
    const base = Date.parse('2026-01-01T00:00:00.000Z');
    for (let i = 0; i < 1200; i++) {
      const ts = new Date(base + i * 1000).toISOString();
      await server.push('transactions', [{ ...transactionToRow(txn(`t${String(i).padStart(4, '0')}`, i + 1, ts), 'Wallet'), updated_at: ts }]);
    }

    const changed = await pullTable(a.store, server, SPEC);
    expect(changed).toBe(1200);
    expect(a.store.rows('transactions')).toHaveLength(1200);
    expect(a.store.cursor('transactions')).toBe(new Date(base + 1199 * 1000).toISOString());
  });

  it('does not apply the same rows twice when the overlap re-reads them', async () => {
    const server = new FakeServer();
    const a = device(server);
    await server.push('transactions', [{ ...transactionToRow(txn('u1', 1, '2026-12-14T10:00:00Z'), 'Wallet'), updated_at: '2026-12-14T10:00:00.000Z' }]);
    expect(await pullTable(a.store, server, SPEC)).toBe(1);
    expect(await pullTable(a.store, server, SPEC)).toBe(0);
  });
});

describe('two devices', () => {
  it('converge after each syncs in turn', async () => {
    const server = new FakeServer();
    const phone = device(server);
    const laptop = device(server);

    phone.store.upsertLocal('transactions', 'u1', transactionToRow(txn('u1', 300, '2026-12-14T09:00:00Z'), 'Wallet'), at('2026-12-14T09:00:00Z'));
    await phone.sync();
    await laptop.sync();

    laptop.store.upsertLocal('transactions', 'u1', transactionToRow(txn('u1', 350, '2026-12-14T09:00:00Z'), 'Wallet'), at('2026-12-14T10:00:00Z'));
    await laptop.sync();
    await phone.sync();

    expect(transactionFromRow(phone.store.get('transactions', 'u1')!.row).amountPaise).toBe(350);
    expect(server.serverRow('u1')?.amount_paise).toBe(350);
  });
});

describe('mapping', () => {
  it('round-trips a transaction, reading bigint strings back as numbers', () => {
    const original = {
      ...txn('11111111-1111-4111-8111-111111111111', 4500, '2026-12-14T10:00:00.000Z'),
      memo: '',
      transferRef: null,
      sourceEmailId: null,
      upiRef: null,
      instrumentType: null,
      cardNumber: null,
      source: null,
      isRecurring: false,
    };
    const row = { ...transactionToRow(original, 'Wallet'), amount_paise: '4500' };
    expect(transactionFromRow(row)).toEqual(original);
  });

  it('round-trips an account', () => {
    const account = { id: 'a1', name: 'HDFC', type: 'bank' as const, openingPaise: 1000000 };
    expect(accountFromRow({ ...accountToRow(account), balance_paise: '1000000' })).toEqual({
      ...account,
      bankName: null,
      accountNumber: null,
    });
  });
});

describe('newUuid', () => {
  it('makes version 4 UUIDs that are different each time', () => {
    const pattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
    const ids = Array.from({ length: 50 }, () => newUuid());
    ids.forEach((id) => expect(id).toMatch(pattern));
    expect(new Set(ids).size).toBe(50);
  });
});
