-- Secure wallet top-ups using provider-hosted PayPal checkout.
-- Package prices are intentionally empty/inactive until Tikora sets its coin pricing policy.

begin;

create table if not exists public.wallet_topup_packages (
  id uuid primary key default gen_random_uuid(),
  label text not null check (char_length(label) between 1 and 80),
  coins bigint not null check (coins > 0),
  amount numeric(12,2) not null check (amount > 0),
  currency_code text not null check (currency_code ~ '^[A-Z]{3}$'),
  display_order integer not null default 0,
  active boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (label, currency_code)
);

create table if not exists public.wallet_topup_orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  package_id uuid not null references public.wallet_topup_packages(id) on delete restrict,
  idempotency_key uuid not null,
  coins bigint not null check (coins > 0),
  amount numeric(12,2) not null check (amount > 0),
  currency_code text not null check (currency_code ~ '^[A-Z]{3}$'),
  status text not null default 'created'
    check (status in ('created', 'completed', 'failed', 'cancelled')),
  provider text not null default 'paypal' check (provider = 'paypal'),
  provider_order_id text unique,
  provider_capture_id text unique,
  approval_url text,
  credited_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, idempotency_key)
);

create index if not exists wallet_topup_orders_user_created_idx
  on public.wallet_topup_orders(user_id, created_at desc);

alter table public.wallet_topup_packages enable row level security;
alter table public.wallet_topup_orders enable row level security;

revoke all on public.wallet_topup_packages from anon, authenticated;
revoke all on public.wallet_topup_orders from anon, authenticated;
grant all on public.wallet_topup_packages to service_role;
grant all on public.wallet_topup_orders to service_role;
grant select on public.wallet_topup_packages to authenticated;
grant select on public.wallet_topup_orders to authenticated;

drop policy if exists "users can view active wallet top-up packages" on public.wallet_topup_packages;
create policy "users can view active wallet top-up packages"
  on public.wallet_topup_packages for select to authenticated
  using (active = true);

drop policy if exists "users can read their own wallet top-up orders" on public.wallet_topup_orders;
create policy "users can read their own wallet top-up orders"
  on public.wallet_topup_orders for select to authenticated
  using (user_id = (select auth.uid()));

-- Only trusted server-side PayPal handlers can call this RPC. The function locks
-- the order and credits the wallet + immutable transaction ledger atomically.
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

    select w.coins into v_balance
    from public.wallets w
    where w.user_id = v_order.user_id;

    if not found then
      raise exception 'Wallet was not found for completed order';
    end if;

    return query select v_balance, true;
    return;
  end if;

  if v_order.status <> 'created' or v_order.provider_order_id is null then
    raise exception 'Wallet top-up order is not payable';
  end if;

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
