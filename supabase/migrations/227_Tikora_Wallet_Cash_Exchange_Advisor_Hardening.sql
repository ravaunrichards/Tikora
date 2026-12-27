-- Tikora migration 227: Wallet Cash Exchange Advisor Hardening
-- Add covering foreign-key indexes and consolidate equivalent authenticated read policies.
begin;

create index if not exists idx_wallet_cash_exchange_admin_audit_actor_created
  on public.wallet_cash_exchange_admin_audit(actor_user_id, created_at desc);

create index if not exists idx_wallet_cash_exchange_settings_updated_by
  on public.wallet_cash_exchange_settings(updated_by);

drop policy if exists "users can read enabled cash coin exchange rates"
  on public.wallet_cash_exchange_settings;
drop policy if exists "owner can read cash coin exchange rates"
  on public.wallet_cash_exchange_settings;

create policy "users and owner can read cash coin exchange rates"
  on public.wallet_cash_exchange_settings
  for select
  to authenticated
  using (enabled = true or public.tikora_admin_portal_is_owner());

comment on index public.idx_wallet_cash_exchange_admin_audit_actor_created is
  'Supports actor-user foreign-key maintenance and recent per-actor audit history.';
comment on index public.idx_wallet_cash_exchange_settings_updated_by is
  'Supports updated_by foreign-key maintenance for owner-managed exchange rates.';

commit;
