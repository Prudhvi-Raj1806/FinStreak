-- FinStreak data model (Postgres). Replaces the Firestore collections under
-- users/{uid}/... Auth stays on Firebase: user_id is the Firebase uid.
--
-- Conventions
--   * Money is integer paise (bigint). Never floating point.
--   * Ids are uuid, generated on the device so offline writes never collide.
--   * Every row is scoped by user_id and carries updated_at + deleted_at so the
--     device can sync with last-write-wins and soft deletes.

create extension if not exists pgcrypto;

create table accounts (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  name text not null,
  type text not null,                       -- bank | cash | credit_card
  balance_paise bigint not null default 0,
  currency text not null default 'INR',
  bank_name text,
  account_number text,
  image_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table categories (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  name text not null,
  type text not null check (type in ('income', 'expense')),
  icon_key text not null default 'tag',
  color_key text not null default 'slate',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table tags (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  label text not null,
  emoji text not null default '🏷️',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table transactions (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  type text not null check (type in ('expense', 'income', 'transfer_out', 'transfer_in')),
  amount_paise bigint not null check (amount_paise >= 0),
  category_id text not null,                -- built-in id or a categories.id
  category_name text not null,
  account_id uuid references accounts(id),
  account_name text not null,
  payee text not null default '',
  memo text not null default '',
  tag_id text,                              -- built-in tag id or a tags.id
  transfer_ref uuid,
  source_email_id text,
  upi_ref text,
  instrument_type text,
  card_number text,
  source text,                              -- sms | email | statement | null
  currency text not null default 'INR',
  is_recurring boolean not null default false,
  occurred_on timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index transactions_user_date on transactions (user_id, occurred_on);
create unique index transactions_email_dedup on transactions (user_id, source_email_id)
  where source_email_id is not null and deleted_at is null;

-- One split per transaction. Lines must add up to the transaction amount; the
-- app ignores a split that no longer matches.
create table transaction_splits (
  transaction_id uuid primary key references transactions(id) on delete cascade,
  user_id text not null,
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create table transaction_split_lines (
  id uuid primary key default gen_random_uuid(),
  transaction_id uuid not null references transactions(id) on delete cascade,
  user_id text not null,
  category_id text not null,
  category_name text not null,
  amount_paise bigint not null check (amount_paise > 0),
  note text not null default '',
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table budgets (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  category_id text not null,
  category_name text not null,
  limit_paise bigint not null check (limit_paise >= 0),
  year int not null,
  month int not null check (month between 1 and 12),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table goals (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  name text not null,
  target_paise bigint not null check (target_paise > 0),
  saved_paise bigint not null default 0,
  target_date date,
  reminders_enabled boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table goal_contributions (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  goal_id uuid not null references goals(id) on delete cascade,
  amount_paise bigint not null check (amount_paise > 0),
  contributed_at timestamptz not null,
  is_recurring boolean not null default false,
  frequency text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table savings_rules (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  name text not null,
  type text not null check (type in ('round_up', 'pay_day')),
  amount_paise bigint not null check (amount_paise > 0),
  day_of_month int check (day_of_month between 1 and 28),
  goal_id uuid references goals(id) on delete set null,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- Each saved amount is recorded once; the key makes re-runs idempotent.
create table savings_sweeps (
  key text primary key,
  user_id text not null,
  rule_id uuid references savings_rules(id) on delete set null,
  amount_paise bigint not null check (amount_paise > 0),
  goal_id uuid references goals(id) on delete set null,
  swept_on timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table loans (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  name text not null,
  type text not null,
  principal_paise bigint not null,
  outstanding_paise bigint not null,
  emi_paise bigint not null,
  interest_rate numeric(6, 3) not null,
  tenure_months int not null,
  remaining_months int not null,
  start_date date not null,
  next_due_date date not null,
  is_active boolean not null default true,
  monthly_reconciled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table emi_payments (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  loan_id uuid not null references loans(id) on delete cascade,
  amount_paise bigint not null,
  due_date date not null,
  paid_on date,
  is_paid boolean not null default false,
  is_on_time boolean,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table investment_holdings (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  name text not null,
  type text not null,
  invested_paise bigint not null,
  current_paise bigint not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table investment_sips (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  name text not null,
  amount_paise bigint not null check (amount_paise > 0),
  frequency text not null check (frequency in ('weekly', 'monthly', 'quarterly')),
  next_date date not null,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table recurring_bills (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  name text not null,
  amount_paise bigint not null check (amount_paise > 0),
  frequency text not null check (frequency in ('weekly', 'monthly', 'quarterly', 'yearly')),
  next_due date not null,
  category_id text not null,
  category_name text not null,
  account_id uuid references accounts(id) on delete set null,
  account_name text,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table split_groups (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  name text not null,
  -- Member ids: 'me' or a split_friends.id. Kept on the group so membership syncs with it.
  member_ids text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table split_friends (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  name text not null,
  phone text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- Superseded by split_groups.member_ids, which syncs. Kept only so existing rows are not lost.
create table split_group_members (
  group_id uuid not null references split_groups(id) on delete cascade,
  member_key text not null,                 -- 'me' or a split_friends.id
  user_id text not null,
  primary key (group_id, member_key)
);

create table split_expenses (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  group_id uuid not null references split_groups(id) on delete cascade,
  description text not null,
  amount_paise bigint not null check (amount_paise > 0),
  paid_by text not null,
  shared_with text[] not null,
  spent_on timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table split_settlements (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  group_id uuid not null references split_groups(id) on delete cascade,
  from_key text not null,
  to_key text not null,
  amount_paise bigint not null check (amount_paise > 0),
  settled_on timestamptz not null,
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table split_group_shares (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,                    -- the owner of the group
  group_id uuid not null references split_groups(id) on delete cascade,
  owner_label text not null,                -- the name friends see
  invite_code text not null unique,
  created_at timestamptz not null default now(),
  revoked_at timestamptz
);
create index split_group_shares_user on split_group_shares (user_id);
-- At most one active share per group, so two requests at once cannot make two codes.
create unique index split_group_shares_one_active on split_group_shares (group_id) where revoked_at is null;

create table split_group_joins (
  share_id uuid not null references split_group_shares(id) on delete cascade,
  user_id text not null,                    -- the friend who joined
  joined_at timestamptz not null default now(),
  primary key (share_id, user_id)
);
create index split_group_joins_user on split_group_joins (user_id);


-- Reconcile streak: one row per user (id is derived from the uid on the device).
create table streaks (
  id uuid primary key,
  user_id text not null,
  current_streak int not null default 0 check (current_streak >= 0),
  longest_streak int not null default 0 check (longest_streak >= 0),
  total_days int not null default 0 check (total_days >= 0),
  reconcile_history text[] not null default '{}',
  last_reconciled timestamptz,
  recovery_month text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index streaks_user_updated_idx on streaks (user_id, updated_at);

-- Sync bookkeeping: one row per device per user, so the server knows what each
-- device has already pulled.
create table sync_devices (
  device_id uuid primary key,
  user_id text not null,
  last_pulled_at timestamptz not null default to_timestamp(0),
  created_at timestamptz not null default now()
);

-- Unparsed bank messages: texts pasted in that looked like a transaction but
-- could not be read fully, kept so they can be entered by hand or dismissed.
create table unparsed_messages (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  body text not null,
  received_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index unparsed_messages_user on unparsed_messages (user_id);
