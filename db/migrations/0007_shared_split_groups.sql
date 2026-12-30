-- Shared split groups. The owner of a group makes a share code, and friends who
-- join see that group read-only. A friend never writes to the owner's rows.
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
