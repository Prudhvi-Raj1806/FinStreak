import { computeNetBalances, suggestSettlements, ME } from '@/domain/split';
import { syncTables, type SyncTableSpec, type Transport } from '../engine';
import {
  friendFromRow,
  friendToRow,
  groupFromRow,
  groupToRow,
  settlementFromRow,
  settlementToRow,
  splitExpenseFromRow,
  splitExpenseToRow,
} from '../entities';
import { createMemoryStore, type LocalStore, type ServerRow } from '../store';

/** Keeps one row per id; the newest copy wins, as the website's routes do. */
class TinyServer implements Transport {
  tables = new Map<string, Map<string, ServerRow>>();

  private table(name: string) {
    let t = this.tables.get(name);
    if (!t) {
      t = new Map();
      this.tables.set(name, t);
    }
    return t;
  }

  async push(table: string, rows: ServerRow[]) {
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
    const rows = [...this.table(table).values()]
      .filter((r) => Date.parse(String(r.updated_at)) > Date.parse(since))
      .map((r) => ({ ...r }));
    return { rows, hasMore: false };
  }
}

const SPECS: SyncTableSpec[] = [
  { name: 'split_friends', pk: 'id' },
  { name: 'split_groups', pk: 'id' },
  { name: 'split_expenses', pk: 'id' },
  { name: 'split_settlements', pk: 'id' },
];

const FRIEND = '44444444-4444-4444-8444-444444444444';
const GROUP = '55555555-5555-4555-8555-555555555555';
const EXPENSE = '66666666-6666-4666-8666-666666666666';

/** Pretends the server returned this row: bigints and arrays come back as they do over the API. */
function fromServer(row: ServerRow): ServerRow {
  return JSON.parse(JSON.stringify(row)) as ServerRow;
}

describe('split mappers round-trip', () => {
  it('friends, groups with members, expenses with sharers, and settlements', () => {
    const friend = { id: FRIEND, name: 'Asha' };
    expect(friendFromRow(fromServer(friendToRow(friend)))).toEqual(friend);

    const group = { id: GROUP, name: 'Goa trip', memberIds: [ME, FRIEND] };
    expect(groupFromRow(fromServer(groupToRow(group)))).toEqual(group);

    const expense = {
      id: EXPENSE,
      groupId: GROUP,
      description: 'Dinner',
      amountPaise: 90000,
      paidBy: ME,
      sharedWith: [ME, FRIEND],
      date: new Date('2026-12-14T10:00:00.000Z'),
    };
    expect(splitExpenseFromRow(fromServer(splitExpenseToRow(expense)))).toEqual(expense);

    const settlement = { id: '77777777-7777-4777-8777-777777777777', groupId: GROUP, fromId: FRIEND, toId: ME, amountPaise: 45000, date: new Date('2026-12-15T10:00:00.000Z') };
    expect(settlementFromRow(fromServer(settlementToRow(settlement)))).toEqual(settlement);
  });
});

describe('split bills across two devices', () => {
  it('a group, its members and its expense reach the other device with the same balances', async () => {
    const server = new TinyServer();
    const phone: LocalStore = createMemoryStore();
    const laptop: LocalStore = createMemoryStore();
    const t = new Date('2026-12-14T10:00:00.000Z');

    phone.upsertLocal('split_friends', FRIEND, friendToRow({ id: FRIEND, name: 'Asha' }), t);
    phone.upsertLocal('split_groups', GROUP, groupToRow({ id: GROUP, name: 'Goa trip', memberIds: [ME, FRIEND] }), t);
    phone.upsertLocal(
      'split_expenses',
      EXPENSE,
      splitExpenseToRow({ id: EXPENSE, groupId: GROUP, description: 'Dinner', amountPaise: 90000, paidBy: ME, sharedWith: [ME, FRIEND], date: t }),
      t,
    );
    await syncTables(phone, server, SPECS);
    await syncTables(laptop, server, SPECS);

    const group = groupFromRow(laptop.get('split_groups', GROUP)!.row);
    const expenses = laptop.rows('split_expenses').map(splitExpenseFromRow);
    const net = computeNetBalances(group.memberIds, expenses, []);
    expect(group.memberIds).toEqual([ME, FRIEND]);
    expect(net).toEqual({ [ME]: 45000, [FRIEND]: -45000 });
    expect(suggestSettlements(net)).toEqual([{ fromId: FRIEND, toId: ME, amountPaise: 45000 }]);
  });
});
