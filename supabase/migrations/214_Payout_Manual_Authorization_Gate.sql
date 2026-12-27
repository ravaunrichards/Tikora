-- 214: Manual authorization gate for PayPal payouts.
-- No user can trigger a merchant-funded payout without an owner-approved,
-- recipient-bound, amount-bound, expiring authorization.

begin;

create table if not exists public.money_movement_payout_authorizations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete restrict,
  recipient_hash text not null check (recipient_hash ~ '^[a-f0-9]{64}$'),
  amount numeric(18,2) not null check (amount > 0),
  currency_code char(3) not null check (currency_code ~ '^[A-Z]{3}$'),
  reason text not null check (char_length(btrim(reason)) between 5 and 500),
  expires_at timestamptz not null,
  authorized_by uuid not null references auth.users(id) on delete restrict,
  consumed_transfer_id uuid,
  created_at timestamptz not null default now(),
  check (expires_at > created_at and expires_at <= created_at + interval '7 days')
);

create index if not exists money_movement_payout_auth_user_idx
  on public.money_movement_payout_authorizations(user_id, expires_at desc);

alter table public.money_movement_payout_authorizations enable row level security;
alter table public.money_movement_payout_authorizations force row level security;
revoke all on public.money_movement_payout_authorizations from public, anon, authenticated;
grant all on public.money_movement_payout_authorizations to service_role;

-- Direct table privileges remain revoked. This policy permits only the owner-authorized
-- SECURITY DEFINER RPC to insert a payout approval while FORCE RLS remains enabled.
drop policy if exists "owner can create payout authorizations" on public.money_movement_payout_authorizations;
create policy "owner can create payout authorizations"
  on public.money_movement_payout_authorizations for insert to public
  with check (public.tikora_admin_portal_is_owner());

alter table public.money_movement_transfers
  add column if not exists payout_authorization_id uuid
  references public.money_movement_payout_authorizations(id) on delete restrict;

create or replace function public.admin_portal_authorize_payout(
  p_user_id uuid,
  p_recipient_hash text,
  p_amount numeric,
  p_currency_code text,
  p_reason text,
  p_expires_at timestamptz
)
returns uuid
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_id uuid;
begin
  if not public.tikora_admin_portal_is_owner() then
    raise exception 'Owner authorization required' using errcode = '42501';
  end if;
  if p_user_id is null or p_recipient_hash !~ '^[a-f0-9]{64}$' or
     p_amount is null or p_amount <= 0 or p_amount <> round(p_amount, 2) or
     p_currency_code !~ '^[A-Z]{3}$' or
     char_length(btrim(coalesce(p_reason,''))) not between 5 and 500 or
     p_expires_at is null or p_expires_at <= now() or
     p_expires_at > now() + interval '7 days' then
    raise exception 'Payout authorization details are invalid';
  end if;

  if not exists (select 1 from public.profiles where id = p_user_id) then
    raise exception 'Payout recipient account was not found';
  end if;

  insert into public.money_movement_payout_authorizations(
    user_id, recipient_hash, amount, currency_code, reason, expires_at, authorized_by, created_at
  ) values (
    p_user_id, p_recipient_hash, p_amount, upper(p_currency_code), btrim(p_reason), p_expires_at, auth.uid(), now()
  ) returning id into v_id;

  insert into public.payment_provider_admin_events(provider_id, actor_user_id, action, details)
  values ('paypal', auth.uid(), 'merchant_preferences_saved',
    jsonb_build_object('action','payout_authorized','authorization_id',v_id,'user_id',p_user_id,
      'amount',p_amount,'currency',upper(p_currency_code),'expires_at',p_expires_at));

  return v_id;
end;
$$;

revoke all on function public.admin_portal_authorize_payout(uuid,text,numeric,text,text,timestamptz) from public, anon;
grant execute on function public.admin_portal_authorize_payout(uuid,text,numeric,text,text,timestamptz) to authenticated;

comment on table public.money_movement_payout_authorizations is
  'Owner-approved, one-use, recipient-bound and amount-bound payout permissions. This is an approval gate, not a proof of available funds.';
comment on column public.money_movement_transfers.payout_authorization_id is
  'Required approval record for merchant-funded payout requests; never infer funding from Tikora virtual coins.';

commit;
