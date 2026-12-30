import { liveRows } from './entities';
import type { SyncTableSpec } from './engine';
import type { LocalStore, ServerRow } from './store';

/**
 * Backup and restore of the ledger as one JSON file.
 *
 * A backup holds the live rows of every synced table in the server's column
 * shape. Restoring adds and updates those rows on this device; the next sync
 * sends them to the server, which keeps them because they are newer. Rows that
 * are not in the file are left alone.
 */

export const BACKUP_FORMAT = 'finstreak-backup';
export const BACKUP_VERSION = 1;
/** Largest file accepted for restore, in characters. */
export const MAX_BACKUP_CHARS = 20_000_000;

const TIMESTAMPS = ['created_at', 'updated_at', 'deleted_at'] as const;

/**
 * Columns each synced table accepts. This mirrors website/lib/server/sync-tables.ts.
 * The server rejects a push that has any other column, so restore drops those
 * columns, and a bad row cannot stop the sync of the tables after it.
 */
export const BACKUP_COLUMNS: Readonly<Record<string, readonly string[]>> = {
  accounts: ['id', 'name', 'type', 'balance_paise', 'currency', 'bank_name', 'account_number', 'image_path', ...TIMESTAMPS],
  categories: ['id', 'name', 'type', 'icon_key', 'color_key', ...TIMESTAMPS],
  tags: ['id', 'label', 'emoji', ...TIMESTAMPS],
  goals: ['id', 'name', 'target_paise', 'saved_paise', 'target_date', 'reminders_enabled', ...TIMESTAMPS],
  goal_contributions: ['id', 'goal_id', 'amount_paise', 'contributed_at', 'is_recurring', 'frequency', ...TIMESTAMPS],
  split_friends: ['id', 'name', 'phone', ...TIMESTAMPS],
  split_groups: ['id', 'name', 'member_ids', ...TIMESTAMPS],
  split_expenses: ['id', 'group_id', 'description', 'amount_paise', 'paid_by', 'shared_with', 'spent_on', ...TIMESTAMPS],
  split_settlements: ['id', 'group_id', 'from_key', 'to_key', 'amount_paise', 'settled_on', 'updated_at', 'deleted_at'],
  budgets: ['id', 'category_id', 'category_name', 'limit_paise', 'year', 'month', ...TIMESTAMPS],
  recurring_bills: [
    'id', 'name', 'amount_paise', 'frequency', 'next_due', 'category_id', 'category_name', 'account_id', 'account_name',
    'active', ...TIMESTAMPS,
  ],
  savings_rules: ['id', 'name', 'type', 'amount_paise', 'day_of_month', 'percent', 'goal_id', 'active', ...TIMESTAMPS],
  unparsed_messages: ['id', 'body', 'received_at', ...TIMESTAMPS],
  savings_sweeps: ['key', 'rule_id', 'amount_paise', 'goal_id', 'swept_on', 'updated_at', 'deleted_at'],
  loans: [
    'id', 'name', 'type', 'principal_paise', 'outstanding_paise', 'emi_paise', 'interest_rate', 'tenure_months',
    'remaining_months', 'start_date', 'next_due_date', 'is_active', 'monthly_reconciled_at', ...TIMESTAMPS,
  ],
  investment_holdings: ['id', 'name', 'type', 'invested_paise', 'current_paise', ...TIMESTAMPS],
  investment_sips: ['id', 'name', 'amount_paise', 'frequency', 'next_date', 'active', ...TIMESTAMPS],
  transactions: [
    'id', 'type', 'amount_paise', 'category_id', 'category_name', 'account_id', 'account_name', 'payee', 'memo',
    'tag_id', 'transfer_ref', 'source_email_id', 'upi_ref', 'instrument_type', 'card_number', 'source', 'currency',
    'is_recurring', 'occurred_on', ...TIMESTAMPS,
  ],
  transaction_splits: ['transaction_id', 'updated_at', 'deleted_at'],
  transaction_split_lines: ['id', 'transaction_id', 'category_id', 'category_name', 'amount_paise', 'note', 'updated_at', 'deleted_at'],
  streaks: ['id', 'current_streak', 'longest_streak', 'total_days', 'reconcile_history', 'last_reconciled', 'recovery_month', ...TIMESTAMPS],
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Savings sweep keys are built from rule and entry ids, such as ru_<id>_<id>. */
const SWEEP_KEY = /^[A-Za-z0-9_-]{1,200}$/;
const MAX_TEXT = 2000;
const MAX_ARRAY = 5000;

export interface BackupResult {
  text: string;
  counts: Record<string, number>;
}

/** Writes every live row of the given tables as one backup document. */
export function buildBackup(store: LocalStore, specs: readonly SyncTableSpec[], now: Date): BackupResult {
  const tables: Record<string, ServerRow[]> = {};
  const counts: Record<string, number> = {};
  for (const spec of specs) {
    const columns = BACKUP_COLUMNS[spec.name];
    if (!columns) continue;
    const rows = liveRows(store.rows(spec.name)).map((row) => pick(row, columns));
    tables[spec.name] = rows;
    counts[spec.name] = rows.length;
  }
  const doc = { format: BACKUP_FORMAT, version: BACKUP_VERSION, exportedAt: now.toISOString(), tables };
  return { text: JSON.stringify(doc), counts };
}

export interface ParsedRow {
  id: string;
  row: ServerRow;
}

export interface ParsedBackup {
  /** Rows that can be restored, grouped by table in sync order. */
  tables: Record<string, ParsedRow[]>;
  counts: Record<string, number>;
  total: number;
  /** Rows in the file that were not restored: invalid, deleted, or another user's streak. */
  skipped: number;
}

export type ParseResult = { ok: true; backup: ParsedBackup } | { ok: false; error: string };

/**
 * Checks a backup file and returns the rows that can be restored. Nothing is
 * written here. `streakId` is this user's streak row id: a streak row for any
 * other user is skipped, so their streak cannot replace this one.
 */
export function parseBackup(text: string, specs: readonly SyncTableSpec[], streakId: string): ParseResult {
  if (text.trim() === '') return { ok: false, error: 'Choose a backup file or paste its contents first.' };
  if (text.length > MAX_BACKUP_CHARS) return { ok: false, error: 'This file is too large to restore.' };

  let doc: unknown;
  try {
    doc = JSON.parse(text);
  } catch {
    return { ok: false, error: 'This is not a FinStreak backup file.' };
  }
  if (!isRecord(doc) || doc.format !== BACKUP_FORMAT) {
    return { ok: false, error: 'This is not a FinStreak backup file.' };
  }
  if (doc.version !== BACKUP_VERSION) {
    return { ok: false, error: 'This backup was made by a different version of FinStreak and cannot be restored here.' };
  }
  if (!isRecord(doc.tables)) return { ok: false, error: 'This backup has no data in it.' };

  const input = doc.tables;
  const known = new Set(specs.map((s) => s.name));
  let skipped = 0;
  for (const [name, value] of Object.entries(input)) {
    if (!known.has(name) && Array.isArray(value)) skipped += value.length;
  }

  const tables: Record<string, ParsedRow[]> = {};
  const counts: Record<string, number> = {};
  let total = 0;
  for (const spec of specs) {
    const raw = input[spec.name];
    if (raw === undefined) continue;
    if (!Array.isArray(raw)) return { ok: false, error: `The ${spec.name} data in this file is malformed.` };
    const columns = BACKUP_COLUMNS[spec.name];
    if (!columns) continue;
    const kept: ParsedRow[] = [];
    for (const item of raw) {
      const parsed = cleanRow(item, spec.name, spec.pk, columns, streakId);
      if (parsed) kept.push(parsed);
      else skipped += 1;
    }
    if (kept.length > 0) {
      tables[spec.name] = kept;
      counts[spec.name] = kept.length;
      total += kept.length;
    }
  }

  if (total === 0) return { ok: false, error: 'No items in this file can be restored.' };
  return { ok: true, backup: { tables, counts, total, skipped } };
}

/**
 * Writes the parsed rows into the local store. Each row is stamped now and marked
 * dirty, so the next sync sends it. Returns how many rows were written.
 */
export function applyBackup(store: LocalStore, backup: ParsedBackup, now: Date): number {
  let written = 0;
  for (const [table, items] of Object.entries(backup.tables)) {
    for (const item of items) {
      store.upsertLocal(table, item.id, item.row, now);
      written += 1;
    }
  }
  return written;
}

function pick(row: ServerRow, columns: readonly string[]): ServerRow {
  const out: ServerRow = {};
  for (const column of columns) {
    if (Object.prototype.hasOwnProperty.call(row, column)) out[column] = row[column];
  }
  return out;
}

function cleanRow(
  raw: unknown,
  table: string,
  pk: string,
  columns: readonly string[],
  streakId: string,
): ParsedRow | null {
  if (!isRecord(raw)) return null;
  const row: ServerRow = {};
  for (const column of columns) {
    if (!Object.prototype.hasOwnProperty.call(raw, column)) continue;
    const value = raw[column];
    if (!isSyncable(value)) return null;
    row[column] = value;
  }
  // A deleted row in the file is not restored.
  if (raw.deleted_at !== undefined && raw.deleted_at !== null) return null;
  if (columns.includes('deleted_at')) row.deleted_at = null;

  const id = raw[pk];
  if (typeof id !== 'string' || !isValidId(table, id)) return null;
  row[pk] = id;
  if (table === 'streaks' && id !== streakId) return null;
  return { id, row };
}

/** The same checks the server applies to each value, so a restored row is always accepted. */
function isSyncable(value: unknown): boolean {
  if (value === null) return true;
  if (typeof value === 'string') return value.length <= MAX_TEXT;
  if (typeof value === 'number') return Number.isFinite(value);
  if (typeof value === 'boolean') return true;
  if (Array.isArray(value)) {
    return value.length <= MAX_ARRAY && value.every((v) => typeof v === 'string' && v.length <= MAX_TEXT);
  }
  return false;
}

function isValidId(table: string, id: string): boolean {
  return table === 'savings_sweeps' ? SWEEP_KEY.test(id) : UUID.test(id);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
