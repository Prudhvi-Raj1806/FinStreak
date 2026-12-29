-- Reverses 0004_split_group_details.sql. Apply by hand, then delete the row for
-- 0004_split_group_details.sql in schema_migrations.
alter table split_groups
  drop column if exists group_type,
  drop column if exists starts_on,
  drop column if exists ends_on;
