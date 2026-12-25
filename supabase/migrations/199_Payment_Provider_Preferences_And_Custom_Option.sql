-- Allow the owner to select any catalogued provider as primary or secondary.
-- A selection is a preference only; checkout remains gated by an implemented,
-- verified provider adapter and server-side credentials.
alter table public.payment_merchant_settings
  drop constraint if exists payment_merchant_settings_primary_merchant_check;
alter table public.payment_merchant_settings
  drop constraint if exists payment_merchant_settings_backup_merchant_check;

alter table public.payment_merchant_settings
  add column if not exists custom_merchant_name text;

alter table public.payment_merchant_settings
  alter column primary_merchant set default 'unselected',
  alter column backup_merchant set default 'none';

-- No provider is silently chosen on the owner's behalf.
update public.payment_merchant_settings
set primary_merchant = 'unselected', backup_merchant = 'none', updated_at = now()
where id = true;

alter table public.payment_merchant_settings
  add constraint payment_merchant_settings_primary_merchant_nonempty
    check (length(btrim(primary_merchant)) between 1 and 120),
  add constraint payment_merchant_settings_backup_merchant_nonempty
    check (length(btrim(backup_merchant)) between 1 and 120),
  add constraint payment_merchant_settings_custom_name_length
    check (custom_merchant_name is null or length(btrim(custom_merchant_name)) <= 120);

comment on column public.payment_merchant_settings.primary_merchant is
  'Owner-selected primary provider catalogue ID or custom sentinel; does not activate checkout.';
comment on column public.payment_merchant_settings.backup_merchant is
  'Owner-selected secondary provider catalogue ID, custom sentinel, or none; does not activate checkout.';
comment on column public.payment_merchant_settings.custom_merchant_name is
  'Optional owner-entered display name when primary or secondary provider is custom.';
