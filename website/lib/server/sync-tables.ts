/**
 * Tables the device syncs, with the columns it may read and write. Mirrors
 * db/schema.sql. The user id is never taken from a request: it always comes
 * from the verified Firebase token. Columns not listed here cannot be written.
 *
 * split_group_members and sync_devices are not synced: group membership lives on
 * split_groups.member_ids instead, and sync_devices is server bookkeeping.
 */
export type SyncTable = {
  /** Primary key column. */
  pk: string;
  /** Every column the device sends and receives, including the pk, updated_at and deleted_at. */
  columns: readonly string[];
};

const timestamps = ["created_at", "updated_at", "deleted_at"] as const;

export const SYNC_TABLES: Readonly<Record<string, SyncTable>> = {
  accounts: {
    pk: "id",
    columns: ["id", "name", "type", "balance_paise", "currency", "bank_name", "account_number", "image_path", ...timestamps],
  },
  categories: {
    pk: "id",
    columns: ["id", "name", "type", "icon_key", "color_key", ...timestamps],
  },
  tags: {
    pk: "id",
    columns: ["id", "label", "emoji", ...timestamps],
  },
  unparsed_messages: {
    pk: "id",
    columns: ["id", "body", "received_at", ...timestamps],
  },
  transactions: {
    pk: "id",
    columns: [
      "id", "type", "amount_paise", "category_id", "category_name", "account_id", "account_name", "payee", "memo",
      "tag_id", "transfer_ref", "source_email_id", "upi_ref", "instrument_type", "card_number", "source", "currency",
      "is_recurring", "occurred_on", ...timestamps,
    ],
  },
  transaction_splits: {
    pk: "transaction_id",
    columns: ["transaction_id", "updated_at", "deleted_at"],
  },
  transaction_split_lines: {
    pk: "id",
    columns: ["id", "transaction_id", "category_id", "category_name", "amount_paise", "note", "updated_at", "deleted_at"],
  },
  streaks: {
    pk: "id",
    columns: ["id", "current_streak", "longest_streak", "total_days", "reconcile_history", "last_reconciled", "recovery_month", ...timestamps],
  },
  budgets: {
    pk: "id",
    columns: ["id", "category_id", "category_name", "limit_paise", "year", "month", ...timestamps],
  },
  goals: {
    pk: "id",
    columns: ["id", "name", "target_paise", "saved_paise", "target_date", "reminders_enabled", ...timestamps],
  },
  goal_contributions: {
    pk: "id",
    columns: ["id", "goal_id", "amount_paise", "contributed_at", "is_recurring", "frequency", ...timestamps],
  },
  savings_rules: {
    pk: "id",
    columns: ["id", "name", "type", "amount_paise", "day_of_month", "percent", "goal_id", "active", ...timestamps],
  },
  savings_sweeps: {
    pk: "key",
    columns: ["key", "rule_id", "amount_paise", "goal_id", "swept_on", "updated_at", "deleted_at"],
  },
  loans: {
    pk: "id",
    columns: [
      "id", "name", "type", "principal_paise", "outstanding_paise", "emi_paise", "interest_rate", "tenure_months",
      "remaining_months", "start_date", "next_due_date", "is_active", "monthly_reconciled_at", ...timestamps,
    ],
  },
  emi_payments: {
    pk: "id",
    columns: ["id", "loan_id", "amount_paise", "due_date", "paid_on", "is_paid", "is_on_time", ...timestamps],
  },
  investment_holdings: {
    pk: "id",
    columns: ["id", "name", "type", "invested_paise", "current_paise", ...timestamps],
  },
  investment_sips: {
    pk: "id",
    columns: ["id", "name", "amount_paise", "frequency", "next_date", "active", ...timestamps],
  },
  recurring_bills: {
    pk: "id",
    columns: [
      "id", "name", "amount_paise", "frequency", "next_due", "category_id", "category_name", "account_id",
      "account_name", "active", ...timestamps,
    ],
  },
  split_groups: {
    pk: "id",
    columns: ["id", "name", "member_ids", "group_type", "starts_on", "ends_on", ...timestamps],
  },
  split_friends: {
    pk: "id",
    columns: ["id", "name", "phone", ...timestamps],
  },
  split_expenses: {
    pk: "id",
    columns: ["id", "group_id", "description", "amount_paise", "paid_by", "shared_with", "spent_on", ...timestamps],
  },
  split_settlements: {
    pk: "id",
    columns: ["id", "group_id", "from_key", "to_key", "amount_paise", "settled_on", "updated_at", "deleted_at"],
  },
};

/** Looks up a synced table by name. Returns null for any name that is not on the list. */
export function syncTable(name: string): SyncTable | null {
  return Object.prototype.hasOwnProperty.call(SYNC_TABLES, name) ? SYNC_TABLES[name] : null;
}
