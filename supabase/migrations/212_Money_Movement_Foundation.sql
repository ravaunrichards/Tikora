-- 212: Money movement foundation (provider pay-ins, payouts and person-to-person transfers).
-- This migration adds a guarded transaction model only. It does NOT activate a provider,
-- move funds, create a cash balance, or convert Tikora virtual coins into redeemable money.
-- Provider adapters, compliance approval and legal authorization are required before execution.

begin;

create table if not exists public.payment_provider_capabilities (
  provider_id text not null references public.payment_provider_activation(provider_id) on delete cascade,
  capability text not null check (capability in (
    'payin','payout','p2p_transfer','bank_transfer','mobile_money',
    'refund','recurring','merchant_settlement'
  )),
  adapter_available boolean not null default false,
  enabled boolean not null default false,
  activation_status text not null default 'not_configured'
    check (activation_status in ('not_configured','credentials_missing','testing','verified','suspended')),
  last_test_status text not null default 'not_tested'
    check (last_test_status in ('not_tested','passed','failed')),
  verified_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key(provider_id, capability),
  check (not enabled or (adapter_available and activation_status='verified'
    and last_test_status='passed' and verified_at is not null))
);

insert into public.payment_provider_capabilities(provider_id, capability)
select p.provider_id, c.capability
from public.payment_provider_activation p
cross join (values
  ('payin'),('payout'),('p2p_transfer'),('bank_transfer'),
  ('mobile_money'),('refund'),('recurring'),('merchant_settlement')
) as c(capability)
on conflict (provider_id, capability) do nothing;

-- PayPal has an existing checkout adapter, but its current verified live readiness
-- is not assumed here. Payout/P2P capabilities remain unavailable until separately built
-- and approved by PayPal for the merchant account.
update public.payment_provider_capabilities
set adapter_available=true
where provider_id='paypal' and capability='payin';

alter table public.payment_provider_capabilities enable row level security;
revoke all on public.payment_provider_capabilities from public, anon, authenticated;
grant select on public.payment_provider_capabilities to authenticated;
grant all on public.payment_provider_capabilities to service_role;
drop policy if exists "admins can read provider capabilities" on public.payment_provider_capabilities;
create policy "admins can read provider capabilities"
  on public.payment_provider_capabilities for select to authenticated
  using (public.is_tikora_admin());

-- Store only a provider-side customer/KYC reference and decision state. Identity documents,
-- bank account numbers and raw card data must remain with the regulated provider/KYC vendor.
create table if not exists public.money_movement_profiles (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  compliance_status text not null default 'not_started'
    check (compliance_status in ('not_started','pending','verified','rejected','restricted','expired')),
  verification_provider text,
  provider_customer_ref text,
  residence_country char(2),
  risk_tier text not null default 'unassessed'
    check (risk_tier in ('unassessed','standard','elevated','high')),
  reviewed_at timestamptz,
  review_expires_at timestamptz,
  transfer_restriction_reason text,
  updated_at timestamptz not null default now(),
  check (compliance_status <> 'verified' or
    (verification_provider is not null and provider_customer_ref is not null and reviewed_at is not null))
);

alter table public.money_movement_profiles enable row level security;
revoke all on public.money_movement_profiles from public, anon, authenticated;
grant select on public.money_movement_profiles to authenticated;
grant all on public.money_movement_profiles to service_role;
drop policy if exists "users can read own money movement profile" on public.money_movement_profiles;
create policy "users can read own money movement profile"
  on public.money_movement_profiles for select to authenticated
  using (user_id = (select auth.uid()));

-- A destination stores a token/recipient reference issued by a provider, never raw bank,
-- card or mobile-money credentials. Provider vault references must be non-reversible here.
create table if not exists public.money_movement_destinations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  provider_id text not null references public.payment_provider_activation(provider_id),
  destination_type text not null
    check (destination_type in ('bank_account','mobile_wallet','provider_wallet','card','merchant_account')),
  provider_recipient_ref text not null,
  display_label text not null check (char_length(display_label) between 1 and 80),
  currency_code char(3) check (currency_code is null or currency_code ~ '^[A-Z]{3}$'),
  country_code char(2),
  status text not null default 'pending_verification'
    check (status in ('pending_verification','verified','disabled','rejected')),
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id, provider_id, provider_recipient_ref)
);

create index if not exists money_movement_destinations_user_idx
  on public.money_movement_destinations(user_id, created_at desc);
alter table public.money_movement_destinations enable row level security;
revoke all on public.money_movement_destinations from public, anon, authenticated;
grant select on public.money_movement_destinations to authenticated;
grant all on public.money_movement_destinations to service_role;
drop policy if exists "users can read own money movement destinations" on public.money_movement_destinations;
create policy "users can read own money movement destinations"
  on public.money_movement_destinations for select to authenticated
  using (user_id = (select auth.uid()));

create table if not exists public.money_movement_transfers (
  id uuid primary key default gen_random_uuid(),
  sender_user_id uuid references public.profiles(id) on delete restrict,
  recipient_user_id uuid references public.profiles(id) on delete restrict,
  destination_id uuid references public.money_movement_destinations(id) on delete restrict,
  transfer_type text not null
    check (transfer_type in ('person_to_person','bank_payout','mobile_money_payout','provider_wallet_payout','merchant_settlement','refund')),
  direction text not null check (direction in ('inbound','outbound','internal')),
  provider_id text not null references public.payment_provider_activation(provider_id),
  capability text not null check (capability in ('payin','payout','p2p_transfer','bank_transfer','mobile_money','refund','merchant_settlement')),
  amount numeric(18,2) not null check (amount > 0),
  fee_amount numeric(18,2) not null default 0 check (fee_amount >= 0),
  currency_code char(3) not null check (currency_code ~ '^[A-Z]{3}$'),
  status text not null default 'created'
    check (status in ('created','awaiting_compliance','awaiting_funding','funded','processing',
      'completed','failed','cancelled','reversed','under_review')),
  idempotency_key uuid not null,
  provider_transfer_ref text,
  provider_status text,
  failure_code text,
  failure_message_safe text,
  initiated_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (sender_user_id is not null or recipient_user_id is not null),
  check (sender_user_id is null or recipient_user_id is null or sender_user_id <> recipient_user_id),
  check (
    (transfer_type='person_to_person' and direction='internal'
      and sender_user_id is not null and recipient_user_id is not null and destination_id is null
      and capability='p2p_transfer')
    or
    (transfer_type in ('bank_payout','mobile_money_payout','provider_wallet_payout')
      and direction='outbound' and sender_user_id is not null and destination_id is not null
      and capability in ('payout','bank_transfer','mobile_money'))
    or
    (transfer_type in ('merchant_settlement','refund') and direction='outbound'
      and sender_user_id is not null and capability in ('merchant_settlement','refund'))
    or
    (direction='inbound' and recipient_user_id is not null and capability='payin')
  ),
  unique(sender_user_id, idempotency_key)
);

create index if not exists money_movement_transfers_sender_idx
  on public.money_movement_transfers(sender_user_id, created_at desc);
create index if not exists money_movement_transfers_recipient_idx
  on public.money_movement_transfers(recipient_user_id, created_at desc);
create index if not exists money_movement_transfers_status_idx
  on public.money_movement_transfers(status, created_at);
create unique index if not exists money_movement_provider_ref_uidx
  on public.money_movement_transfers(provider_id, provider_transfer_ref)
  where provider_transfer_ref is not null;

alter table public.money_movement_transfers enable row level security;
revoke all on public.money_movement_transfers from public, anon, authenticated;
grant select on public.money_movement_transfers to authenticated;
grant all on public.money_movement_transfers to service_role;
drop policy if exists "participants can read their money movement transfers" on public.money_movement_transfers;
create policy "participants can read their money movement transfers"
  on public.money_movement_transfers for select to authenticated
  using (sender_user_id = (select auth.uid()) or recipient_user_id = (select auth.uid()));

-- Immutable, deduplicated provider callbacks and internal state-transition audit.
create table if not exists public.money_movement_events (
  id uuid primary key default gen_random_uuid(),
  transfer_id uuid references public.money_movement_transfers(id) on delete restrict,
  provider_id text not null references public.payment_provider_activation(provider_id),
  environment text not null default 'live' check (environment in ('live','sandbox')),
  provider_event_id text not null,
  event_type text not null,
  payload_sha256 text not null check (payload_sha256 ~ '^[a-f0-9]{64}$'),
  processing_status text not null default 'received'
    check (processing_status in ('received','processing','processed','ignored','failed')),
  received_at timestamptz not null default now(),
  processed_at timestamptz,
  failure_code text,
  unique(provider_id, environment, provider_event_id)
);

alter table public.money_movement_events enable row level security;
revoke all on public.money_movement_events from public, anon, authenticated;
grant all on public.money_movement_events to service_role;

comment on table public.payment_provider_capabilities is
  'Capability-level gates: a provider can support pay-in without supporting payout or P2P. Disabled until adapter, credentials and tests are verified.';
comment on table public.money_movement_profiles is
  'Compliance state only; identity evidence is held by the approved KYC provider, not this database.';
comment on table public.money_movement_destinations is
  'Provider vault references only; never store raw bank account, card or mobile-money credentials.';
comment on table public.money_movement_transfers is
  'Money transfer intents and lifecycle records. This is not the virtual coin wallet and does not itself execute settlement.';
comment on table public.money_movement_events is
  'Deduplicated provider event log for money movement lifecycle processing.';

commit;
