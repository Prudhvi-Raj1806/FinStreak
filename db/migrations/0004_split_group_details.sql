-- Split groups: the type of group (Home, Trip, Couple, Friends or Other) and the
-- dates it runs from and to. Adds nullable columns only, so existing groups and
-- the app before this change are unaffected.
alter table split_groups add column if not exists group_type text;
alter table split_groups add column if not exists starts_on date;
alter table split_groups add column if not exists ends_on date;
