-- Savings rules: two more kinds, a weekly amount and a percentage of each salary
-- credit. The percent column is used only by the salary kind, which needs no fixed
-- amount. Existing rules are unchanged, and the old kinds keep their meaning.
alter table savings_rules drop constraint if exists savings_rules_type_check;
alter table savings_rules add constraint savings_rules_type_check
  check (type in ('round_up', 'pay_day', 'weekly', 'salary_percent'));
alter table savings_rules add column if not exists percent int
  check (percent between 1 and 100);
alter table savings_rules drop constraint if exists savings_rules_amount_paise_check;
alter table savings_rules add constraint savings_rules_amount_by_kind
  check ((type = 'salary_percent' and percent is not null)
      or (type <> 'salary_percent' and amount_paise > 0));
