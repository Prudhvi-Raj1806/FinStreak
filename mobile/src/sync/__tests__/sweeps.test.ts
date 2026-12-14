import { cashEntriesFrom, pendingSweeps, type SavingsRule } from '@/domain/savings';
import { syncTables, type SyncTableSpec, type Transport } from '../engine';
import { goalFromRow, goalToRow, savingsRuleFromRow, savingsRuleToRow, sweepFromRow } from '../entities';
import { transactionFromRow, transactionToRow } from '../mapping';
import { createMemoryStore, type LocalStore, type ServerRow } from '../store';
import { contributionIdFor, recordSweeps } from '../sweeps';

/** A server that keeps one row per primary key, and the newest copy wins. */
class TinyServer implements Transport {
  tables = new Map<string, Map<string, ServerRow>>();
  private pk: Record<string, string> = { savings_sweeps: 'key' };

  private table(name: string) {
    let t = this.tables.get(name);
    if (!t) {
      t = new Map();
      this.tables.set(name, t);
    }
    return t;
  }

  async push(table: string, rows: ServerRow[]) {
    const key = this.pk[table] ?? 'id';
    const t = this.table(table);
    for (const row of rows) {
      const id = String(row[key]);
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
  { name: 'goals', pk: 'id' },
  { name: 'savings_rules', pk: 'id' },
  { name: 'transactions', pk: 'id' },
  { name: 'savings_sweeps', pk: 'key' },
  { name: 'goal_contributions', pk: 'id' },
];

const RULE_ID = '11111111-1111-4111-8111-111111111111';
const GOAL_ID = '22222222-2222-4222-8222-222222222222';
const TXN_ID = '33333333-3333-4333-8333-333333333333';

describe('savings sweeps across two devices', () => {
  it('record one sweep and one contribution, even when both devices sweep before syncing', async () => {
    const server = new TinyServer();
    const phone = createMemoryStore();
    const laptop = createMemoryStore();

    // Seed a goal, a round-up rule and an expense on the phone, then sync it up.
    const seedAt = new Date('2026-12-02T09:00:00.000Z');
    phone.upsertLocal('goals', GOAL_ID, goalToRow({ id: GOAL_ID, name: 'Goa', targetPaise: 1000000, targetDate: null }), seedAt);
    phone.upsertLocal(
      'savings_rules',
      RULE_ID,
      savingsRuleToRow({ id: RULE_ID, name: 'Coffee', type: 'round_up', amountPaise: 1000, active: true, createdAt: new Date('2026-12-01T00:00:00.000Z'), goalId: GOAL_ID }),
      seedAt,
    );
    phone.upsertLocal(
      'transactions',
      TXN_ID,
      transactionToRow({ id: TXN_ID, type: 'expense', amountPaise: 1234, category: 'Food', payee: 'Cafe', accountId: null, tagId: null, occurredOn: new Date('2026-12-10T00:00:00.000Z') }, ''),
      seedAt,
    );
    await syncTables(phone, server, SPECS);
    await syncTables(laptop, server, SPECS);

    // Both devices work out the pending sweep before either has synced it.
    const now = new Date('2026-12-14T10:00:00.000Z');
    const pendingOn = (store: LocalStore) => {
      const rules: SavingsRule[] = store.rows('savings_rules').map(savingsRuleFromRow);
      const txns = store.rows('transactions').map(transactionFromRow);
      const applied = new Set(store.rows('savings_sweeps').map((r) => sweepFromRow(r).key));
      return pendingSweeps(rules, cashEntriesFrom(txns), applied, now);
    };
    const goalIds = new Set(goalIdsOn(phone));
    const phonePending = pendingOn(phone);
    const laptopPending = pendingOn(laptop);
    expect(phonePending).toHaveLength(1);
    expect(laptopPending).toHaveLength(1);

    recordSweeps(phone, phonePending, goalIds, new Date('2026-12-14T10:00:00.000Z'));
    recordSweeps(laptop, laptopPending, goalIds, new Date('2026-12-14T10:05:00.000Z'));

    // Each device syncs; then the phone pulls the laptop's copy.
    await syncTables(phone, server, SPECS);
    await syncTables(laptop, server, SPECS);
    await syncTables(phone, server, SPECS);

    const key = phonePending[0].key;
    expect(server.tables.get('savings_sweeps')?.size).toBe(1);
    expect(server.tables.get('goal_contributions')?.size).toBe(1);
    expect(server.tables.get('goal_contributions')?.has(contributionIdFor(key))).toBe(true);
    // 1,234 paise rounds up to the next 1,000-paise step (2,000), so the sweep is 766 paise.
    expect(sweepFromRow(server.tables.get('savings_sweeps')!.get(key)!).amountPaise).toBe(766);

    // Nothing is left to sweep on either device, and no copy is still waiting to be pushed.
    expect(pendingOn(phone)).toHaveLength(0);
    expect(pendingOn(laptop)).toHaveLength(0);
    expect(phone.dirtyRows('savings_sweeps')).toHaveLength(0);
    expect(laptop.dirtyRows('goal_contributions')).toHaveLength(0);
  });
});

/** Goal ids a device currently holds. */
function goalIdsOn(store: LocalStore): string[] {
  return store.rows('goals').map((r) => goalFromRow(r).id);
}
