-- Payment merchant preferences and server-owned activation status.
-- Credentials are intentionally never stored in these tables.
create table if not exists public.payment_merchant_settings (
  id boolean primary key default true check (id),
  primary_merchant text not null default 'paypal' check (primary_merchant in ('paypal','wipay')),
  backup_merchant text not null default 'wipay' check (backup_merchant in ('paypal','wipay','none')),
  checkout_behavior text not null default 'customer' check (checkout_behavior in ('customer','default_with_alternatives')),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id)
);
insert into public.payment_merchant_settings (id, primary_merchant, backup_merchant, checkout_behavior)
values (true, 'paypal', 'wipay', 'customer')
on conflict (id) do nothing;

create table if not exists public.payment_provider_activation (
  provider_id text primary key check (provider_id in ('paypal','wipay')),
  enabled boolean not null default false,
  activation_status text not null default 'pending_verification'
    check (activation_status in ('pending_verification','credentials_missing','testing','verified','suspended')),
  credentials_configured boolean not null default false,
  last_test_status text not null default 'not_tested'
    check (last_test_status in ('not_tested','passed','failed')),
  last_test_at timestamptz,
  verified_at timestamptz,
  updated_at timestamptz not null default now()
);
insert into public.payment_provider_activation (provider_id, enabled, activation_status, credentials_configured, last_test_status)
values
  ('paypal', false, 'pending_verification', false, 'not_tested'),
  ('wipay', false, 'pending_verification', false, 'not_tested')
on conflict (provider_id) do nothing;

alter table public.payment_merchant_settings enable row level security;
alter table public.payment_provider_activation enable row level security;

drop policy if exists "Admins can read payment merchant settings" on public.payment_merchant_settings;
create policy "Admins can read payment merchant settings" on public.payment_merchant_settings
for select to authenticated
using (exists (select 1 from public.tikora_admins a where a.user_id = auth.uid()));

drop policy if exists "Super admins can update payment merchant settings" on public.payment_merchant_settings;
create policy "Super admins can update payment merchant settings" on public.payment_merchant_settings
for update to authenticated
using (exists (select 1 from public.tikora_admins a where a.user_id = auth.uid() and a.role = 'super_admin'))
with check (exists (select 1 from public.tikora_admins a where a.user_id = auth.uid() and a.role = 'super_admin'));

drop policy if exists "Admins can read payment provider activation" on public.payment_provider_activation;
create policy "Admins can read payment provider activation" on public.payment_provider_activation
for select to authenticated
using (exists (select 1 from public.tikora_admins a where a.user_id = auth.uid()));

revoke all on public.payment_merchant_settings from anon, authenticated;
grant select, update on public.payment_merchant_settings to authenticated;
revoke all on public.payment_provider_activation from anon, authenticated;
grant select on public.payment_provider_activation to authenticated;
grant all on public.payment_provider_activation to service_role;

comment on table public.payment_merchant_settings is 'Admin-controlled merchant preference only; never stores payment credentials or enables provider routing by itself.';
comment on table public.payment_provider_activation is 'Server-managed activation evidence. A provider is usable only when enabled, verified, credentials configured, and last test passed.';
