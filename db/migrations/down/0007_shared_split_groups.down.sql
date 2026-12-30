-- Reverses 0007_shared_split_groups.sql. Apply by hand, then delete the row for
-- 0007_shared_split_groups.sql in schema_migrations.
drop table if exists split_group_joins;
drop table if exists split_group_shares;
