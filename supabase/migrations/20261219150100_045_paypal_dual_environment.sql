begin;

alter table public.wallet_topup_orders
  add column if not exists payment_environment text not null default 'live';

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'wallet_topup_orders_payment_environment_check'
      and conrelid = 'public.wallet_topup_orders'::regclass
  ) then
    alter table public.wallet_topup_orders
      add constraint wallet_topup_orders_payment_environment_check
      check (payment_environment in ('live', 'sandbox'));
  end if;
end;
$$;

create index if not exists wallet_topup_orders_environment_created_idx
  on public.wallet_topup_orders(payment_environment, created_at desc);

comment on column public.wallet_topup_orders.payment_environment is
  'PayPal environment used to create and capture this order. Immutable after creation by server workflow; defaults legacy orders to live.';


-- Sandbox payments must never credit production wallets or production ledgers.
create table if not exists public.wallet_sandbox_balances (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  coins bigint not null default 0 check (coins >= 0),
  updated_at timestamptz not null default now()
);

create table if not exists public.wallet_sandbox_transactions (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references public.wallet_topup_orders(id) on delete restrict,
  user_id uuid not null references public.profiles(id) on delete cascade,
  coins bigint not null check (coins > 0),
  capture_id text not null unique,
  created_at timestamptz not null default now()
);

alter table public.wallet_sandbox_balances enable row level security;
alter table public.wallet_sandbox_transactions enable row level security;
revoke all on public.wallet_sandbox_balances, public.wallet_sandbox_transactions from anon, authenticated;
grant all on public.wallet_sandbox_balances, public.wallet_sandbox_transactions to service_role;

create or replace function public.credit_tikora_wallet_topup(
  p_order_id uuid,
  p_capture_id text
)
returns table(coins_remaining bigint, already_credited boolean)
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_order public.wallet_topup_orders%rowtype;
  v_balance bigint;
begin
  if p_capture_id is null or length(trim(p_capture_id)) < 5 then
    raise exception 'A valid provider capture ID is required';
  end if;

  select * into v_order
  from public.wallet_topup_orders
  where id = p_order_id
  for update;

  if not found then
    raise exception 'Wallet top-up order was not found';
  end if;

  if v_order.status = 'completed' then
    if v_order.provider_capture_id <> p_capture_id then
      raise exception 'Order was already credited with a different capture';
    end if;

    if v_order.payment_environment = 'sandbox' then
      select b.coins into v_balance
      from public.wallet_sandbox_balances b
      where b.user_id = v_order.user_id;
    else
      select w.coins into v_balance
      from public.wallets w
      where w.user_id = v_order.user_id;
    end if;

    if not found then
      raise exception 'Wallet balance was not found for completed order';
    end if;

    return query select v_balance, true;
    return;
  end if;

  if v_order.status <> 'created' or v_order.provider_order_id is null then
    raise exception 'Wallet top-up order is not payable';
  end if;

  if v_order.payment_environment = 'sandbox' then
    insert into public.wallet_sandbox_balances (user_id, coins)
    values (v_order.user_id, 0)
    on conflict (user_id) do nothing;

    update public.wallet_sandbox_balances
      set coins = coins + v_order.coins,
          updated_at = now()
      where user_id = v_order.user_id
      returning coins into v_balance;

    insert into public.wallet_sandbox_transactions (
      order_id, user_id, coins, capture_id
    ) values (
      v_order.id, v_order.user_id, v_order.coins, p_capture_id
    );
  else
    update public.wallets
      set coins = coins + v_order.coins,
          updated_at = now()
      where user_id = v_order.user_id
      returning coins into v_balance;

    if v_balance is null then
      raise exception 'Wallet was not initialized for this account';
    end if;

    insert into public.wallet_transactions (
      user_id, transaction_type, amount, reference_id, note
    ) values (
      v_order.user_id,
      'purchase',
      v_order.coins,
      v_order.id,
      'Verified PayPal wallet top-up capture ' || p_capture_id
    );
  end if;

  update public.wallet_topup_orders
    set status = 'completed',
        provider_capture_id = p_capture_id,
        credited_at = now(),
        updated_at = now()
    where id = v_order.id;

  return query select v_balance, false;
end;
$$;

revoke all on function public.credit_tikora_wallet_topup(uuid, text) from public, anon, authenticated;
grant execute on function public.credit_tikora_wallet_topup(uuid, text) to service_role;

commit;
