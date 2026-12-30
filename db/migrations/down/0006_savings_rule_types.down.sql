-- Reverses 0006_savings_rule_types.sql. Apply by hand, then delete the row for
-- 0006_savings_rule_types.sql in schema_migrations. Rules of the new kinds must be
-- removed first, or the old constraints will refuse them.
alter table savings_rules drop constraint if exists savings_rules_amount_by_kind;
alter table savings_rules add constraint savings_rules_amount_paise_check check (amount_paise > 0);
alter table savings_rules drop constraint if exists savings_rules_type_check;
alter table savings_rules add constraint savings_rules_type_check
  check (type in ('round_up', 'pay_day'));
alter table savings_rules drop column if exists percent;
