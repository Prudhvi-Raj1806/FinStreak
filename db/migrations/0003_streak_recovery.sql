-- Streak recovery: the month (YYYY-MM) in which the user last used their one
-- monthly recovery. Null until the first recovery. Adds a nullable column only,
-- so existing rows and the app before this change are unaffected.
alter table streaks add column if not exists recovery_month text;
