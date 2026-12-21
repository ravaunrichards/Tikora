-- Phase 9: wallet balance separation, payment audit, financial cases and gift studio foundations.
-- Existing aggregate balances are preserved: historical coins are classified as purchased.
begin;

alter table public.wallets
  add column if not exists purchased_coins bigint not null default 0,
  add column if not exists promotional_coins bigint not null default 0;

update public.wallets
set purchased_coins = coins,
    promotional_coins = 0
where purchased_coins = 0
  and promotional_coins = 0
  and coins > 0;

create or replace function public.tikora_reconcile_wallet_buckets()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_delta bigint;
  v_promotional_spend bigint;
begin
  if tg_op = 'INSERT' then
    if new.purchased_coins = 0 and new.promotional_coins = 0 and new.coins > 0 then
      new.purchased_coins := new.coins;
    elsif new.coins <> new.purchased_coins + new.promotional_coins then
      raise exception 'Wallet total must equal purchased plus promotional coins';
    end if;
    return new;
  end if;

  if new.coins is distinct from old.coins
     and new.purchased_coins is not distinct from old.purchased_coins
     and new.promotional_coins is not distinct from old.promotional_coins then
    v_delta := new.coins - old.coins;
    if v_delta > 0 then
      new.purchased_coins := new.purchased_coins + v_delta;
    elsif v_delta < 0 then
      v_promotional_spend := least(new.promotional_coins, abs(v_delta));
      new.promotional_coins := new.promotional_coins - v_promotional_spend;
      new.purchased_coins := new.purchased_coins - (abs(v_delta) - v_promotional_spend);
    end if;
  end if;

  if new.purchased_coins < 0 or new.promotional_coins < 0
     or new.coins <> new.purchased_coins + new.promotional_coins then
    raise exception 'Wallet bucket invariant failed';
  end if;
  return new;
end;
$$;

drop trigger if exists tikora_reconcile_wallet_buckets on public.wallets;
create trigger tikora_reconcile_wallet_buckets
before insert or update of coins, purchased_coins, promotional_coins
on public.wallets
for each row execute function public.tikora_reconcile_wallet_buckets();

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.wallets'::regclass
      and conname = 'wallets_coin_buckets_match_check'
  ) then
    alter table public.wallets
      add constraint wallets_coin_buckets_match_check
      check (coins = purchased_coins + promotional_coins
        and purchased_coins >= 0 and promotional_coins >= 0);
  end if;
end;
$$;

alter table public.wallet_transactions
  add column if not exists idempotency_key uuid;

alter table public.wallet_transactions
  drop constraint if exists wallet_transactions_transaction_type_check;
alter table public.wallet_transactions
  add constraint wallet_transactions_transaction_type_check
  check (transaction_type = any (array[
    'purchase','gift_spend','refund','admin_adjustment','promotional_credit','chargeback'
  ]::text[]));

create unique index if not exists wallet_transactions_idempotency_key_uidx
  on public.wallet_transactions(idempotency_key)
  where idempotency_key is not null;

create table if not exists public.wallet_payment_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null check (provider in ('paypal','apple','google','other')),
  payment_environment text not null default 'live' check (payment_environment in ('live','sandbox')),
  provider_event_id text not null,
  event_type text not null,
  order_id uuid references public.wallet_topup_orders(id) on delete set null,
  user_id uuid references public.profiles(id) on delete set null,
  payload_sha256 text not null check (payload_sha256 ~ '^[a-f0-9]{64}$'),
  processing_status text not null default 'received'
    check (processing_status in ('received','processing','processed','ignored','failed')),
  processing_started_at timestamptz,
  received_at timestamptz not null default now(),
  processed_at timestamptz,
  failure_code text,
  unique(provider, payment_environment, provider_event_id)
);
alter table public.wallet_payment_events enable row level security;
revoke all on public.wallet_payment_events from anon, authenticated;
grant select, insert, update on public.wallet_payment_events to service_role;

create table if not exists public.wallet_financial_cases (
  id uuid primary key default gen_random_uuid(),
  provider text not null check (provider in ('paypal','apple','google','other')),
  payment_environment text not null default 'live' check (payment_environment in ('live','sandbox')),
  provider_case_id text not null,
  user_id uuid references public.profiles(id) on delete set null,
  topup_order_id uuid references public.wallet_topup_orders(id) on delete set null,
  case_type text not null check (case_type in ('refund','dispute','chargeback')),
  status text not null default 'opened'
    check (status in ('opened','under_review','won','lost','refunded','reversed','closed')),
  amount numeric(14,2) check (amount is null or amount >= 0),
  currency_code text check (currency_code is null or currency_code ~ '^[A-Z]{3}$'),
  coins_affected bigint not null default 0 check (coins_affected >= 0),
  reason text,
  provider_updated_at timestamptz,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(provider, payment_environment, provider_case_id)
);
alter table public.wallet_financial_cases enable row level security;
drop policy if exists "admins can inspect wallet financial cases" on public.wallet_financial_cases;
create policy "admins can inspect wallet financial cases"
  on public.wallet_financial_cases for select to authenticated
  using (public.is_tikora_admin());
revoke insert, update, delete on public.wallet_financial_cases from anon, authenticated;
grant select on public.wallet_financial_cases to authenticated;
grant select, insert, update on public.wallet_financial_cases to service_role;

create or replace function public.admin_update_wallet_financial_case(
  p_case_id uuid,
  p_status text,
  p_note text default null
)
returns boolean
language plpgsql
security definer
set search_path = ''
set row_security = 'off'
as $$
declare
  v_case public.wallet_financial_cases%rowtype;
begin
  if auth.uid() is null or not public.is_tikora_admin() then
    raise exception 'Administrator access required';
  end if;
  if p_status not in ('opened','under_review','won','lost','refunded','reversed','closed') then
    raise exception 'Invalid financial case status';
  end if;
  update public.wallet_financial_cases
  set status = p_status,
      reason = case when nullif(trim(p_note), '') is null then reason else left(coalesce(reason || E'\n', '') || trim(p_note), 1000) end,
      updated_at = now()
  where id = p_case_id
  returning * into v_case;
  if not found then raise exception 'Financial case was not found'; end if;
  insert into public.wallet_financial_audit(actor_user_id, case_id, order_id, action, details)
  values (auth.uid(), v_case.id, v_case.topup_order_id, 'financial_case_' || p_status,
    jsonb_build_object('provider', v_case.provider, 'provider_case_id', v_case.provider_case_id, 'note', p_note));
  return true;
end;
$$;
revoke all on function public.admin_update_wallet_financial_case(uuid,text,text) from public, anon;
grant execute on function public.admin_update_wallet_financial_case(uuid,text,text) to authenticated;

create table if not exists public.wallet_financial_audit (
  id uuid primary key default gen_random_uuid(),
  actor_user_id uuid references public.profiles(id) on delete set null,
  order_id uuid references public.wallet_topup_orders(id) on delete set null,
  case_id uuid references public.wallet_financial_cases(id) on delete set null,
  action text not null,
  idempotency_key uuid,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
alter table public.wallet_financial_audit enable row level security;
revoke all on public.wallet_financial_audit from anon, authenticated;
grant select, insert on public.wallet_financial_audit to service_role;
create unique index if not exists wallet_financial_audit_idempotency_uidx
  on public.wallet_financial_audit(idempotency_key)
  where idempotency_key is not null;

create or replace function public.record_tikora_wallet_financial_audit()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  insert into public.wallet_financial_audit(
    actor_user_id, order_id, action, idempotency_key, details
  ) values (
    new.user_id,
    case when new.transaction_type = 'purchase' then new.reference_id else null end,
    'wallet_' || new.transaction_type,
    new.idempotency_key,
    jsonb_build_object(
      'transaction_id', new.id,
      'amount', new.amount,
      'reference_id', new.reference_id,
      'note', new.note
    )
  )
  on conflict (idempotency_key) where idempotency_key is not null do nothing;
  return new;
end;
$$;
drop trigger if exists tikora_wallet_financial_audit on public.wallet_transactions;
create trigger tikora_wallet_financial_audit
after insert on public.wallet_transactions
for each row execute function public.record_tikora_wallet_financial_audit();

create table if not exists public.wallet_gift_favorites (
  user_id uuid not null references public.profiles(id) on delete cascade,
  gift_id text not null references public.gifts(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key(user_id, gift_id)
);
alter table public.wallet_gift_favorites enable row level security;
drop policy if exists "users manage their own gift favorites" on public.wallet_gift_favorites;
create policy "users manage their own gift favorites"
  on public.wallet_gift_favorites for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
grant select, insert, delete on public.wallet_gift_favorites to authenticated;

create table if not exists public.gift_assets (
  id uuid primary key default gen_random_uuid(),
  gift_id text not null references public.gifts(id) on delete cascade,
  asset_type text not null check (asset_type in ('2d','3d','cinematic','fullscreen')),
  asset_url text not null,
  preview_url text,
  animation_config jsonb not null default '{}'::jsonb,
  status text not null default 'draft' check (status in ('draft','published','archived')),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (asset_url ~ '^https://'),
  check (preview_url is null or preview_url ~ '^https://')
);
alter table public.gift_assets enable row level security;
drop policy if exists "published gift assets are readable" on public.gift_assets;
create policy "published gift assets are readable"
  on public.gift_assets for select to authenticated
  using (status = 'published');
drop policy if exists "admins can inspect gift studio assets" on public.gift_assets;
create policy "admins can inspect gift studio assets"
  on public.gift_assets for select to authenticated
  using (public.is_tikora_admin());
revoke insert, update, delete on public.gift_assets from anon, authenticated;
grant select on public.gift_assets to authenticated;

create or replace function public.admin_save_gift_asset(
  p_id uuid,
  p_gift_id text,
  p_asset_type text,
  p_asset_url text,
  p_preview_url text,
  p_animation_config jsonb,
  p_status text
)
returns uuid
language plpgsql
security definer
set search_path = ''
set row_security = 'off'
as $$
declare
  v_id uuid;
begin
  if auth.uid() is null or not public.is_tikora_admin() then
    raise exception 'Administrator access required';
  end if;
  if p_asset_type not in ('2d','3d','cinematic','fullscreen')
     or p_status not in ('draft','published','archived')
     or p_asset_url is null or p_asset_url !~ '^https://'
     or (p_preview_url is not null and p_preview_url !~ '^https://') then
    raise exception 'Invalid gift asset configuration';
  end if;

  if p_id is null then
    insert into public.gift_assets(
      gift_id, asset_type, asset_url, preview_url, animation_config, status, created_by
    ) values (
      p_gift_id, p_asset_type, p_asset_url, p_preview_url,
      coalesce(p_animation_config, '{}'::jsonb), p_status, auth.uid()
    ) returning id into v_id;
  else
    update public.gift_assets
    set gift_id = p_gift_id,
        asset_type = p_asset_type,
        asset_url = p_asset_url,
        preview_url = p_preview_url,
        animation_config = coalesce(p_animation_config, '{}'::jsonb),
        status = p_status,
        updated_at = now()
    where id = p_id
    returning id into v_id;
    if v_id is null then raise exception 'Gift asset was not found'; end if;
  end if;
  insert into public.wallet_financial_audit(actor_user_id, action, details)
  values (auth.uid(), 'gift_asset_' || p_status,
    jsonb_build_object('gift_asset_id', v_id, 'gift_id', p_gift_id, 'asset_type', p_asset_type));
  return v_id;
end;
$$;
revoke all on function public.admin_save_gift_asset(uuid,text,text,text,text,jsonb,text) from public, anon;
grant execute on function public.admin_save_gift_asset(uuid,text,text,text,text,jsonb,text) to authenticated;

create or replace function public.credit_tikora_promotional_coins(
  p_user_id uuid,
  p_coins bigint,
  p_idempotency_key uuid,
  p_note text default 'Tikora promotional reward'
)
returns bigint
language plpgsql
security definer
set search_path = ''
set row_security = 'off'
as $$
declare
  v_balance bigint;
  v_existing_user uuid;
  v_existing_amount bigint;
begin
  if auth.uid() is null or not public.is_tikora_admin() then
    raise exception 'Administrator access required';
  end if;
  if p_user_id is null or p_coins is null or p_coins <= 0 or p_coins > 100000000
     or p_idempotency_key is null then
    raise exception 'Invalid promotional coin credit';
  end if;

  select user_id, amount into v_existing_user, v_existing_amount
  from public.wallet_transactions
  where idempotency_key = p_idempotency_key;
  if found then
    if v_existing_user <> p_user_id or v_existing_amount <> p_coins then
      raise exception 'Idempotency key was already used for a different credit';
    end if;
    select coins into v_balance from public.wallets where user_id = p_user_id;
    return coalesce(v_balance, 0);
  end if;

  update public.wallets
  set coins = coins + p_coins,
      promotional_coins = promotional_coins + p_coins,
      updated_at = now()
  where user_id = p_user_id
  returning coins into v_balance;
  if v_balance is null then raise exception 'Wallet was not initialized'; end if;

  insert into public.wallet_transactions(
    user_id, transaction_type, amount, note, idempotency_key
  ) values (
    p_user_id, 'promotional_credit', p_coins, left(coalesce(p_note, 'Promotional reward'), 240), p_idempotency_key
  );
  -- The wallet_transactions AFTER INSERT trigger writes the corresponding financial audit record.
  return v_balance;
end;
$$;
revoke all on function public.credit_tikora_promotional_coins(uuid,bigint,uuid,text) from public, anon;
grant execute on function public.credit_tikora_promotional_coins(uuid,bigint,uuid,text) to authenticated;

-- Restrict ledger writes: only trusted server-side operations may create financial movements.
revoke insert, update, delete on public.wallet_transactions from anon, authenticated;
grant select on public.wallet_transactions to authenticated;

commit;
