-- TIKORA migration 230: Advanced Settings & Privacy Preferences
-- Extend the existing owner-scoped account preference record. Existing columns,
-- defaults, row-level security and current settings remain unchanged.

begin;

alter table public.account_preferences
  add column if not exists advanced_settings jsonb not null default '{}'::jsonb;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.account_preferences'::regclass
      and conname = 'account_preferences_advanced_settings_object_check'
  ) then
    alter table public.account_preferences
      add constraint account_preferences_advanced_settings_object_check
      check (jsonb_typeof(advanced_settings) = 'object');
  end if;
end;
$$;

comment on column public.account_preferences.advanced_settings is
  'Owner-scoped TIKORA advanced settings and privacy preferences. Keep secrets and authentication credentials out of this JSON object.';

commit;
