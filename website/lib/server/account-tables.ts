/**
 * Every table that holds a user's data, parents before children (the same order
 * as db/schema.sql). Account deletion removes rows from these in reverse, so
 * children go first. lib/server/__tests__/account-tables.test.ts checks this
 * list against the schema, so a new table cannot be left out by accident.
 */
export const ACCOUNT_TABLES: readonly string[] = [
  "accounts",
  "categories",
  "tags",
  "transactions",
  "transaction_splits",
  "transaction_split_lines",
  "budgets",
  "goals",
  "goal_contributions",
  "savings_rules",
  "savings_sweeps",
  "loans",
  "emi_payments",
  "investment_holdings",
  "investment_sips",
  "recurring_bills",
  "split_groups",
  "split_friends",
  "split_group_members",
  "split_expenses",
  "split_settlements",
  "split_group_shares",
  "split_group_joins",
  "streaks",
  "unparsed_messages",
  "sync_devices",
];
