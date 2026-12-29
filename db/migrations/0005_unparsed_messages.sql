-- Unparsed bank messages: texts pasted in that looked like a transaction but
-- could not be read fully, kept so they can be entered by hand or dismissed.
-- A new table only, so nothing existing changes and the app before this change
-- is unaffected.
create table if not exists unparsed_messages (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  body text not null,
  received_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index if not exists unparsed_messages_user on unparsed_messages (user_id);
