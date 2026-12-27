-- 225: Safe settled-cash to Tikora coin exchange.
-- This is a one-way exchange from a user's settled fiat cash ledger into purchased coins.
-- It never converts gifted/purchased coins into cash and never enables external payouts.
begin;

alter table public.money_movement_transfers
  drop constraint if exists money_movement_transfers_transfer_type_check;
alter table public.money_movement_transfers
  add constraint money_movement_transfers_transfer_type_check
  check (transfer_type = any (array[
    'person_to_person','bank_payout','mobile_money_payout','provider_wallet_payout',
    'merchant_settlement','refund','provider_deposit','wallet_exchange'
  ]::text[]));

alter table public.money_movement_transfers
  drop constraint if exists money_movement_transfers_capability_check;
alter table public.money_movement_transfers
  add constraint money_movement_transfers_capability_check
  check (capability = any (array[
    'payin','payout','p2p_transfer','bank_transfer','mobile_money',
    'refund','merchant_settlement','wallet_exchange'
  ]::text[]));

alter table public.money_movement_transfers
  drop constraint if exists money_movement_transfers_check2;
alter table public.money_movement_transfers
  add constraint money_movement_transfers_check2
  check (
    (transfer_type='person_to_person' and direction='internal'
      and sender_user_id is not null and recipient_user_id is not null
      and destination_id is null and capability='p2p_transfer')
    or
    (transfer_type in ('bank_payout','mobile_money_payout','provider_wallet_payout')
      and direction='outbound' and sender_user_id is not null
      and destination_id is not null
      and capability in ('payout','bank_transfer','mobile_money'))
    or
    (transfer_type in ('merchant_settlement','refund') and direction='outbound'
      and sender_user_id is not null
      and capability in ('merchant_settlement','refund'))
    or
    (direction='inbound' and recipient_user_id is not null and capability='payin')
    or
    (transfer_type='wallet_exchange' and direction='outbound'
      and sender_user_id is not null and recipient_user_id is null
      and destination_id is null and capability='wallet_exchange')
  );

create table if not exists public.wallet_cash_exchange_settings (
  currency_code char(3) primary key check (currency_code ~ '^[A-Z]{3}$'),
  coins_per_unit numeric(18,6) not null check (coins_per_unit > 0),
  minimum_amount numeric(18,2) not null check (minimum_amount > 0),
  maximum_amount numeric(18,2) not null check (maximum_amount >= minimum_amount),
  enabled boolean not null default false,
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);
alter table public.wallet_cash_exchange_settings enable row level security;
revoke all on public.wallet_cash_exchange_settings from public, anon, authenticated;
grant select on public.wallet_cash_exchange_settings to authenticated;
grant all on public.wallet_cash_exchange_settings to service_role;
drop policy if exists "users can read enabled cash coin exchange rates" on public.wallet_cash_exchange_settings;
create policy "users can read enabled cash coin exchange rates"
  on public.wallet_cash_exchange_settings for select to authenticated
  using (enabled = true);
drop policy if exists "owner can read cash coin exchange rates" on public.wallet_cash_exchange_settings;
create policy "owner can read cash coin exchange rates"
  on public.wallet_cash_exchange_settings for select to authenticated
  using (public.tikora_admin_portal_is_owner());

create table if not exists public.wallet_cash_exchanges (
  id uuid primary key default gen_random_uuid(),
  transfer_id uuid not null unique references public.money_movement_transfers(id) on delete restrict,
  user_id uuid not null references public.profiles(id) on delete restrict,
  currency_code char(3) not null check (currency_code ~ '^[A-Z]{3}$'),
  cash_amount numeric(18,2) not null check (cash_amount > 0),
  coins_per_unit numeric(18,6) not null check (coins_per_unit > 0),
  coins_credited bigint not null check (coins_credited > 0),
  request_id uuid not null,
  created_at timestamptz not null default now(),
  unique(user_id, request_id)
);
create index if not exists wallet_cash_exchanges_user_created_idx
  on public.wallet_cash_exchanges(user_id, created_at desc);
alter table public.wallet_cash_exchanges enable row level security;
revoke all on public.wallet_cash_exchanges from public, anon, authenticated;
grant select on public.wallet_cash_exchanges to authenticated;
grant all on public.wallet_cash_exchanges to service_role;
drop policy if exists "users can read their own cash coin exchanges" on public.wallet_cash_exchanges;
create policy "users can read their own cash coin exchanges"
  on public.wallet_cash_exchanges for select to authenticated
  using (user_id = (select auth.uid()));

create table if not exists public.wallet_cash_exchange_admin_audit (
  id uuid primary key default gen_random_uuid(),
  actor_user_id uuid not null references auth.users(id) on delete restrict,
  currency_code char(3) not null check (currency_code ~ '^[A-Z]{3}$'),
  previous_settings jsonb,
  new_settings jsonb not null,
  created_at timestamptz not null default now()
);
alter table public.wallet_cash_exchange_admin_audit enable row level security;
revoke all on public.wallet_cash_exchange_admin_audit from public, anon, authenticated;
grant select on public.wallet_cash_exchange_admin_audit to authenticated;
grant all on public.wallet_cash_exchange_admin_audit to service_role;
drop policy if exists "owner can read cash coin exchange settings audit" on public.wallet_cash_exchange_admin_audit;
create policy "owner can read cash coin exchange settings audit"
  on public.wallet_cash_exchange_admin_audit for select to authenticated
  using (public.tikora_admin_portal_is_owner());

create or replace function public.admin_save_wallet_cash_exchange_rate(
  p_currency_code text,
  p_coins_per_unit numeric,
  p_minimum_amount numeric,
  p_maximum_amount numeric,
  p_enabled boolean
)
returns boolean
language plpgsql
security definer
set search_path = ''
set row_security = 'off'
as $$
declare
  v_currency text := upper(coalesce(p_currency_code, ''));
  v_before jsonb;
  v_after jsonb;
begin
  if not public.tikora_admin_portal_is_owner() then
    raise exception 'Owner authorization required' using errcode = '42501';
  end if;
  if v_currency !~ '^[A-Z]{3}$'
     or p_coins_per_unit is null or p_coins_per_unit <= 0
     or p_coins_per_unit > 1000000
     or p_minimum_amount is null or p_minimum_amount <= 0
     or p_maximum_amount is null or p_maximum_amount < p_minimum_amount
     or p_maximum_amount > 100000
     or p_enabled is null then
    raise exception 'Cash-to-coin exchange rate details are invalid';
  end if;

  select to_jsonb(s) into v_before
  from public.wallet_cash_exchange_settings s
  where s.currency_code = v_currency
  for update;

  insert into public.wallet_cash_exchange_settings(
    currency_code, coins_per_unit, minimum_amount, maximum_amount,
    enabled, updated_by, updated_at
  ) values (
    v_currency, p_coins_per_unit, p_minimum_amount, p_maximum_amount,
    p_enabled, auth.uid(), now()
  )
  on conflict(currency_code) do update set
    coins_per_unit = excluded.coins_per_unit,
    minimum_amount = excluded.minimum_amount,
    maximum_amount = excluded.maximum_amount,
    enabled = excluded.enabled,
    updated_by = excluded.updated_by,
    updated_at = now();

  select to_jsonb(s) into v_after
  from public.wallet_cash_exchange_settings s
  where s.currency_code = v_currency;

  insert into public.wallet_cash_exchange_admin_audit(
    actor_user_id, currency_code, previous_settings, new_settings
  ) values (auth.uid(), v_currency, v_before, v_after);

  return true;
end;
$$;
revoke all on function public.admin_save_wallet_cash_exchange_rate(text,numeric,numeric,numeric,boolean) from public, anon;
grant execute on function public.admin_save_wallet_cash_exchange_rate(text,numeric,numeric,numeric,boolean) to authenticated;

create or replace function public.wallet_exchange_cash_for_coins(
  p_amount numeric,
  p_currency_code text,
  p_request_id uuid
)
returns table(
  exchange_id uuid,
  transfer_id uuid,
  cash_amount numeric,
  currency_code text,
  coins_credited bigint
)
language plpgsql
security definer
set search_path = ''
set row_security = 'off'
as $$
declare
  v_user uuid := auth.uid();
  v_currency text := upper(coalesce(p_currency_code, ''));
  v_rate public.wallet_cash_exchange_settings%rowtype;
  v_existing public.wallet_cash_exchanges%rowtype;
  v_customer_account uuid;
  v_clearing_account uuid;
  v_wallet_balance bigint;
  v_coins bigint;
  v_transfer_id uuid;
  v_journal_id uuid;
  v_exchange_id uuid;
begin
  if v_user is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if p_request_id is null or v_currency !~ '^[A-Z]{3}$'
     or p_amount is null or p_amount <= 0 or p_amount > 100000
     or p_amount <> round(p_amount,2) then
    raise exception 'Enter a valid exchange amount, currency and request ID';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_user::text || ':' || p_request_id::text, 0));

  select * into v_existing
  from public.wallet_cash_exchanges
  where user_id = v_user and request_id = p_request_id;
  if found then
    if v_existing.cash_amount <> p_amount or v_existing.currency_code <> v_currency then
      raise exception 'This request ID was already used for a different exchange';
    end if;
    return query select v_existing.id, v_existing.transfer_id,
      v_existing.cash_amount, v_existing.currency_code, v_existing.coins_credited;
    return;
  end if;

  select * into v_rate
  from public.wallet_cash_exchange_settings
  where currency_code = v_currency and enabled = true
  for share;
  if not found then
    raise exception 'Cash-to-coin exchange is not enabled for this currency';
  end if;
  if p_amount < v_rate.minimum_amount or p_amount > v_rate.maximum_amount then
    raise exception 'Exchange amount is outside the configured limits';
  end if;

  v_coins := floor(p_amount * v_rate.coins_per_unit)::bigint;
  if v_coins <= 0 or v_coins > 100000000 then
    raise exception 'Exchange result is outside the supported coin limit';
  end if;

  insert into public.money_movement_accounts(user_id,currency_code,account_type)
  values(v_user,v_currency,'customer_liability')
  on conflict(user_id,currency_code,account_type) do nothing;

  select id into v_customer_account
  from public.money_movement_accounts
  where user_id=v_user and currency_code=v_currency
    and account_type='customer_liability' and account_status='open'
  for update;
  if v_customer_account is null then
    raise exception 'Cash account is not available for exchange';
  end if;

  -- The provider-clearing account has a partial unique index for (currency_code, account_type)
  -- where user_id IS NULL. Use the same conflict target so simultaneous first exchanges
  -- for a currency converge on one shared clearing account.
  insert into public.money_movement_accounts(user_id,currency_code,account_type)
  values(null,v_currency,'provider_clearing')
  on conflict (currency_code,account_type)
    where user_id is null and account_type='provider_clearing'
    do nothing;

  select id into v_clearing_account
  from public.money_movement_accounts
  where user_id is null and currency_code=v_currency
    and account_type='provider_clearing'
  for update;

  if public.money_movement_account_balance(v_user,v_currency) < p_amount then
    raise exception 'Insufficient settled cash balance';
  end if;

  insert into public.wallets(user_id,coins,purchased_coins,promotional_coins)
  values(v_user,0,0,0)
  on conflict(user_id) do nothing;
  select coins into v_wallet_balance
  from public.wallets where user_id=v_user for update;

  insert into public.money_movement_transfers(
    sender_user_id, transfer_type, direction, provider_id, capability,
    amount, fee_amount, currency_code, status, idempotency_key,
    initiated_at, completed_at, provider_status
  ) values (
    v_user, 'wallet_exchange', 'outbound', 'tikora-internal', 'wallet_exchange',
    p_amount, 0, v_currency, 'completed', p_request_id,
    now(), now(), 'INTERNAL_CASH_TO_COIN_EXCHANGE'
  ) returning id into v_transfer_id;

  insert into public.money_movement_journals(transfer_id,currency_code,memo)
  values(v_transfer_id,v_currency,'Settled cash exchanged for Tikora coins')
  returning id into v_journal_id;

  insert into public.money_movement_ledger_entries(journal_id,account_id,entry_side,amount)
  values
    (v_journal_id,v_customer_account,'debit',p_amount),
    (v_journal_id,v_clearing_account,'credit',p_amount);

  update public.wallets
  set coins = coins + v_coins,
      purchased_coins = purchased_coins + v_coins,
      updated_at = now()
  where user_id = v_user
  returning coins into v_wallet_balance;

  insert into public.wallet_transactions(
    user_id, transaction_type, amount, reference_id, note, idempotency_key
  ) values (
    v_user, 'purchase', v_coins, v_transfer_id,
    'Purchased with settled ' || v_currency || ' cash through Tikora Wallet exchange',
    p_request_id
  );

  insert into public.wallet_cash_exchanges(
    transfer_id,user_id,currency_code,cash_amount,coins_per_unit,coins_credited,request_id
  ) values (
    v_transfer_id,v_user,v_currency,p_amount,v_rate.coins_per_unit,v_coins,p_request_id
  ) returning id into v_exchange_id;

  return query select v_exchange_id,v_transfer_id,p_amount,v_currency::char(3),v_coins;
end;
$$;
revoke all on function public.wallet_exchange_cash_for_coins(numeric,text,uuid) from public, anon;
grant execute on function public.wallet_exchange_cash_for_coins(numeric,text,uuid) to authenticated;


create or replace function public.wallet_cash_exchange_reject_mutation()
returns trigger
language plpgsql
security definer
set search_path = ''
as 'BEGIN
  RAISE EXCEPTION ''Wallet cash exchange receipts are append-only'';
END;';
revoke all on function public.wallet_cash_exchange_reject_mutation() from public, anon, authenticated;
drop trigger if exists wallet_cash_exchange_receipts_immutable on public.wallet_cash_exchanges;
create trigger wallet_cash_exchange_receipts_immutable
before update or delete on public.wallet_cash_exchanges
for each row execute function public.wallet_cash_exchange_reject_mutation();

drop trigger if exists wallet_cash_exchange_admin_audit_immutable on public.wallet_cash_exchange_admin_audit;
create trigger wallet_cash_exchange_admin_audit_immutable
before update or delete on public.wallet_cash_exchange_admin_audit
for each row execute function public.wallet_cash_exchange_reject_mutation();

comment on table public.wallet_cash_exchange_settings is
  'Owner-configured, per-currency settled-cash-to-coin conversion rates. Disabled until explicitly activated by the owner.';
comment on table public.wallet_cash_exchanges is
  'Immutable exchange receipts linking cash-ledger debits to purchased coin credits. Coin balances are never redeemable cash.';
comment on function public.wallet_exchange_cash_for_coins(numeric,text,uuid) is
  'Atomically exchanges settled fiat cash for Tikora purchased coins with idempotency and balanced cash-ledger postings.';
comment on function public.admin_save_wallet_cash_exchange_rate(text,numeric,numeric,numeric,boolean) is
  'Owner-only cash-to-coin rate management with an append-only before/after audit record.';

commit;
