-- PENDING. Do not apply until the app sets app.user_id in every transaction (see db/pending/README.md).
-- Turns on row level security for every user table. Owner-only: a row is visible and writable only
-- when user_id matches the id the app set for the request. FORCE makes the table owner subject to it too.

alter table accounts enable row level security;
alter table accounts force row level security;
drop policy if exists owner_only on accounts;
create policy owner_only on accounts
  using (user_id = current_setting('app.user_id', true))
  with check (user_id = current_setting('app.user_id', true));

alter table categories enable row level security;
alter table categories force row level security;
drop policy if exists owner_only on categories;
create policy owner_only on categories
  using (user_id = current_setting('app.user_id', true))
  with check (user_id = current_setting('app.user_id', true));

alter table tags enable row level security;
alter table tags force row level security;
drop policy if exists owner_only on tags;
create policy owner_only on tags
  using (user_id = current_setting('app.user_id', true))
  with check (user_id = current_setting('app.user_id', true));

alter table transactions enable row level security;
alter table transactions force row level security;
drop policy if exists owner_only on transactions;
create policy owner_only on transactions
  using (user_id = current_setting('app.user_id', true))
  with check (user_id = current_setting('app.user_id', true));

alter table transaction_splits enable row level security;
alter table transaction_splits force row level security;
drop policy if exists owner_only on transaction_splits;
create policy owner_only on transaction_splits
  using (user_id = current_setting('app.user_id', true))
  with check (user_id = current_setting('app.user_id', true));

alter table transaction_split_lines enable row level security;
alter table transaction_split_lines force row level security;
drop policy if exists owner_only on transaction_split_lines;
create policy owner_only on transaction_split_lines
  using (user_id = current_setting('app.user_id', true))
  with check (user_id = current_setting('app.user_id', true));

alter table budgets enable row level security;
alter table budgets force row level security;
drop policy if exists owner_only on budgets;
create policy owner_only on budgets
  using (user_id = current_setting('app.user_id', true))
  with check (user_id = current_setting('app.user_id', true));

alter table goals enable row level security;
alter table goals force row level security;
drop policy if exists owner_only on goals;
create policy owner_only on goals
  using (user_id = current_setting('app.user_id', true))
  with check (user_id = current_setting('app.user_id', true));

alter table goal_contributions enable row level security;
alter table goal_contributions force row level security;
drop policy if exists owner_only on goal_contributions;
create policy owner_only on goal_contributions
  using (user_id = current_setting('app.user_id', true))
  with check (user_id = current_setting('app.user_id', true));

alter table savings_rules enable row level security;
alter table savings_rules force row level security;
drop policy if exists owner_only on savings_rules;
create policy owner_only on savings_rules
  using (user_id = current_setting('app.user_id', true))
  with check (user_id = current_setting('app.user_id', true));

alter table savings_sweeps enable row level security;
alter table savings_sweeps force row level security;
drop policy if exists owner_only on savings_sweeps;
create policy owner_only on savings_sweeps
  using (user_id = current_setting('app.user_id', true))
  with check (user_id = current_setting('app.user_id', true));

alter table loans enable row level security;
alter table loans force row level security;
drop policy if exists owner_only on loans;
create policy owner_only on loans
  using (user_id = current_setting('app.user_id', true))
  with check (user_id = current_setting('app.user_id', true));

alter table emi_payments enable row level security;
alter table emi_payments force row level security;
drop policy if exists owner_only on emi_payments;
create policy owner_only on emi_payments
  using (user_id = current_setting('app.user_id', true))
  with check (user_id = current_setting('app.user_id', true));

alter table investment_holdings enable row level security;
alter table investment_holdings force row level security;
drop policy if exists owner_only on investment_holdings;
create policy owner_only on investment_holdings
  using (user_id = current_setting('app.user_id', true))
  with check (user_id = current_setting('app.user_id', true));

alter table investment_sips enable row level security;
alter table investment_sips force row level security;
drop policy if exists owner_only on investment_sips;
create policy owner_only on investment_sips
  using (user_id = current_setting('app.user_id', true))
  with check (user_id = current_setting('app.user_id', true));

alter table recurring_bills enable row level security;
alter table recurring_bills force row level security;
drop policy if exists owner_only on recurring_bills;
create policy owner_only on recurring_bills
  using (user_id = current_setting('app.user_id', true))
  with check (user_id = current_setting('app.user_id', true));

alter table split_groups enable row level security;
alter table split_groups force row level security;
drop policy if exists owner_only on split_groups;
create policy owner_only on split_groups
  using (user_id = current_setting('app.user_id', true))
  with check (user_id = current_setting('app.user_id', true));

alter table split_friends enable row level security;
alter table split_friends force row level security;
drop policy if exists owner_only on split_friends;
create policy owner_only on split_friends
  using (user_id = current_setting('app.user_id', true))
  with check (user_id = current_setting('app.user_id', true));

alter table split_group_members enable row level security;
alter table split_group_members force row level security;
drop policy if exists owner_only on split_group_members;
create policy owner_only on split_group_members
  using (user_id = current_setting('app.user_id', true))
  with check (user_id = current_setting('app.user_id', true));

alter table split_expenses enable row level security;
alter table split_expenses force row level security;
drop policy if exists owner_only on split_expenses;
create policy owner_only on split_expenses
  using (user_id = current_setting('app.user_id', true))
  with check (user_id = current_setting('app.user_id', true));

alter table split_settlements enable row level security;
alter table split_settlements force row level security;
drop policy if exists owner_only on split_settlements;
create policy owner_only on split_settlements
  using (user_id = current_setting('app.user_id', true))
  with check (user_id = current_setting('app.user_id', true));

alter table unparsed_messages enable row level security;
alter table unparsed_messages force row level security;
drop policy if exists owner_only on unparsed_messages;
create policy owner_only on unparsed_messages
  using (user_id = current_setting('app.user_id', true))
  with check (user_id = current_setting('app.user_id', true));

alter table streaks enable row level security;
alter table streaks force row level security;
drop policy if exists owner_only on streaks;
create policy owner_only on streaks
  using (user_id = current_setting('app.user_id', true))
  with check (user_id = current_setting('app.user_id', true));

alter table sync_devices enable row level security;
alter table sync_devices force row level security;
drop policy if exists owner_only on sync_devices;
create policy owner_only on sync_devices
  using (user_id = current_setting('app.user_id', true))
  with check (user_id = current_setting('app.user_id', true));

-- Shared split: the share and join routes read another user's group, so they need a
-- read path (a function or a policy) before this is applied. See the shared split routes.
alter table split_group_shares enable row level security;
alter table split_group_shares force row level security;
drop policy if exists owner_only on split_group_shares;
create policy owner_only on split_group_shares
  using (user_id = current_setting('app.user_id', true))
  with check (user_id = current_setting('app.user_id', true));

alter table split_group_joins enable row level security;
alter table split_group_joins force row level security;
drop policy if exists owner_only on split_group_joins;
create policy owner_only on split_group_joins
  using (user_id = current_setting('app.user_id', true))
  with check (user_id = current_setting('app.user_id', true));
