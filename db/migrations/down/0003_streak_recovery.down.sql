-- Reverses 0003_streak_recovery.sql. Apply by hand, then delete the row for
-- 0003_streak_recovery.sql in schema_migrations.
alter table streaks drop column if exists recovery_month;
