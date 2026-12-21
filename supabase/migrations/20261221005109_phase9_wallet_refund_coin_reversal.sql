-- Phase 9: idempotent refund/chargeback coin reversals and future-credit debt recovery.
begin;

create table if not exists public.wallet_coin_reversal_debts (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  outstanding_coins bigint not null default 0 check (outstanding_coins >= 0),
  updated_at timestamptz not null default now()
);
alter table public.wallet_coin_reversal_debts enable row level security;
revoke all on public.wallet_coin_reversal_debts from anon, authenticated;
grant select, insert, update on public.wallet_coin_reversal_debts to service_role;

create table if not exists public.wallet_reversal_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null check (provider in ('paypal','apple','google','other')),
  payment_environment text not null check (payment_environment in ('live','sandbox')),
  provider_event_id text not null,
  case_id uuid references public.wallet_financial_cases(id) on delete set null,
  order_id uuid not null references public.wallet_topup_orders(id) on delete restrict,
  user_id uuid not null references public.profiles(id) on delete restrict,
  coins_requested bigint not null check (coins_requested > 0),
  coins_reversed bigint not null default 0 check (coins_reversed >= 0),
  debt_added bigint not null default 0 check (debt_added >= 0),
  created_at timestamptz not null default now(),
  unique(provider, payment_environment, provider_event_id),
  unique(case_id)
);
alter table public.wallet_reversal_events enable row level security;
revoke all on public.wallet_reversal_events from anon, authenticated;
grant select, insert, update on public.wallet_reversal_events to service_role;

create or replace function public.reverse_tikora_wallet_topup(
  p_order_id uuid,
  p_provider_event_id text,
  p_case_id uuid,
  p_coins bigint,
  p_reason text default 'refund'
)
returns jsonb
language plpgsql
security definer
set search_path = ''
set row_security = 'off'
as $$
declare
  v_order public.wallet_topup_orders%rowtype;
  v_event_id uuid;
  v_wallet public.wallets%rowtype;
  v_already_reversed bigint;
  v_reverse bigint;
  v_take_purchased bigint;
  v_take_promotional bigint;
  v_debt bigint;
  v_existing public.wallet_reversal_events%rowtype;
  v_type text;
begin
  if p_order_id is null or p_case_id is null
     or nullif(trim(p_provider_event_id), '') is null
     or p_coins is null or p_coins <= 0 then
    raise exception 'A valid refund or chargeback reference and coin amount are required';
  end if;
  if p_reason not in ('refund','chargeback') then
    raise exception 'Invalid wallet reversal reason';
  end if;

  select * into v_order
  from public.wallet_topup_orders
  where id = p_order_id
  for update;
  if not found then raise exception 'Wallet top-up order was not found'; end if;
  if v_order.payment_environment <> 'live' or v_order.status <> 'completed'
     or v_order.provider_capture_id is null then
    raise exception 'Only completed live wallet purchases can be reversed';
  end if;

  select * into v_existing
  from public.wallet_reversal_events
  where case_id = p_case_id
     or (provider = v_order.provider and payment_environment = v_order.payment_environment
         and provider_event_id = p_provider_event_id)
  for update;
  if found then
    if v_existing.order_id <> p_order_id or v_existing.user_id <> v_order.user_id then
      raise exception 'Reversal idempotency reference does not match the original order';
    end if;
    return jsonb_build_object(
      'already_processed', true,
      'coins_reversed', v_existing.coins_reversed,
      'debt_added', v_existing.debt_added
    );
  end if;

  select * into v_wallet
  from public.wallets
  where user_id = v_order.user_id
  for update;
  if not found then raise exception 'Wallet was not initialized for this account'; end if;

  select coalesce(sum(coins_reversed), 0) into v_already_reversed
  from public.wallet_reversal_events
  where order_id = p_order_id;

  v_reverse := least(p_coins, greatest(v_order.coins - v_already_reversed, 0));
  if v_reverse <= 0 then
    raise exception 'The purchased coin amount has already been fully reversed';
  end if;

  v_take_purchased := least(v_wallet.purchased_coins, v_reverse);
  v_take_promotional := least(v_wallet.promotional_coins, v_reverse - v_take_purchased);
  v_debt := v_reverse - v_take_purchased - v_take_promotional;

  insert into public.wallet_reversal_events(
    provider, payment_environment, provider_event_id, case_id,
    order_id, user_id, coins_requested
  ) values (
    v_order.provider, v_order.payment_environment, p_provider_event_id, p_case_id,
    p_order_id, v_order.user_id, p_coins
  ) returning id into v_event_id;

  update public.wallets
  set coins = coins - v_take_purchased - v_take_promotional,
      purchased_coins = purchased_coins - v_take_purchased,
      promotional_coins = promotional_coins - v_take_promotional,
      updated_at = now()
  where user_id = v_order.user_id;

  if v_debt > 0 then
    insert into public.wallet_coin_reversal_debts(user_id, outstanding_coins, updated_at)
    values (v_order.user_id, v_debt, now())
    on conflict (user_id) do update
      set outstanding_coins = public.wallet_coin_reversal_debts.outstanding_coins + excluded.outstanding_coins,
          updated_at = now();
  end if;

  v_type := case when p_reason = 'refund' then 'refund' else 'chargeback' end;
  insert into public.wallet_transactions(
    user_id, transaction_type, amount, reference_id, note, idempotency_key
  ) values (
    v_order.user_id, v_type, -v_reverse, p_order_id,
    'PayPal ' || p_reason || ' reversal for order ' || p_order_id::text,
    v_event_id
  );

  update public.wallet_reversal_events
  set coins_reversed = v_reverse, debt_added = v_debt
  where id = v_event_id;

  insert into public.wallet_financial_audit(
    actor_user_id, order_id, case_id, action, idempotency_key, details
  ) values (
    v_order.user_id, p_order_id, p_case_id, 'wallet_' || p_reason || '_reversal',
    gen_random_uuid(),
    jsonb_build_object(
      'provider_event_id', p_provider_event_id,
      'coins_reversed', v_reverse,
      'purchased_coins_debited', v_take_purchased,
      'promotional_coins_debited', v_take_promotional,
      'debt_added', v_debt
    )
  );

  return jsonb_build_object(
    'already_processed', false,
    'coins_reversed', v_reverse,
    'purchased_coins_debited', v_take_purchased,
    'promotional_coins_debited', v_take_promotional,
    'debt_added', v_debt
  );
end;
$$;
revoke all on function public.reverse_tikora_wallet_topup(uuid,text,uuid,bigint,text) from public, anon, authenticated;
grant execute on function public.reverse_tikora_wallet_topup(uuid,text,uuid,bigint,text) to service_role;

-- Verified purchases repay any outstanding chargeback/refund debt before adding spendable coins.
create or replace function public.credit_tikora_wallet_topup(p_order_id uuid, p_capture_id text)
returns table(coins_remaining bigint, already_credited boolean)
language plpgsql
security definer
set search_path = ''
set row_security = 'off'
as $$
declare
  v_order public.wallet_topup_orders%rowtype;
  v_balance bigint;
  v_debt bigint := 0;
  v_repay bigint := 0;
  v_net_credit bigint;
begin
  if p_capture_id is null or length(trim(p_capture_id)) < 5 then
    raise exception 'A valid provider capture ID is required';
  end if;
  select * into v_order from public.wallet_topup_orders where id = p_order_id for update;
  if not found then raise exception 'Wallet top-up order was not found'; end if;

  if v_order.status = 'completed' then
    if v_order.provider_capture_id <> p_capture_id then
      raise exception 'Order was already credited with a different capture';
    end if;
    if v_order.payment_environment = 'sandbox' then
      select b.coins into v_balance from public.wallet_sandbox_balances b where b.user_id = v_order.user_id;
    else
      select w.coins into v_balance from public.wallets w where w.user_id = v_order.user_id;
    end if;
    if not found then raise exception 'Wallet balance was not found for completed order'; end if;
    return query select v_balance, true;
    return;
  end if;

  if v_order.status <> 'created' or v_order.provider_order_id is null then
    raise exception 'Wallet top-up order is not payable';
  end if;

  if v_order.payment_environment = 'sandbox' then
    insert into public.wallet_sandbox_balances(user_id, coins)
    values (v_order.user_id, 0) on conflict (user_id) do nothing;
    update public.wallet_sandbox_balances
      set coins = coins + v_order.coins, updated_at = now()
      where user_id = v_order.user_id returning coins into v_balance;
    insert into public.wallet_sandbox_transactions(order_id, user_id, coins, capture_id)
    values (v_order.id, v_order.user_id, v_order.coins, p_capture_id);
  else
    select outstanding_coins into v_debt
    from public.wallet_coin_reversal_debts
    where user_id = v_order.user_id
    for update;
    if found then
      v_repay := least(v_debt, v_order.coins);
      update public.wallet_coin_reversal_debts
      set outstanding_coins = outstanding_coins - v_repay, updated_at = now()
      where user_id = v_order.user_id;
    end if;
    v_net_credit := v_order.coins - v_repay;
    update public.wallets
      set coins = coins + v_net_credit,
          purchased_coins = purchased_coins + v_net_credit,
          updated_at = now()
      where user_id = v_order.user_id returning coins into v_balance;
    if v_balance is null then raise exception 'Wallet was not initialized for this account'; end if;
    insert into public.wallet_transactions(
      user_id, transaction_type, amount, reference_id, note
    ) values (
      v_order.user_id, 'purchase', v_order.coins, v_order.id,
      'Verified PayPal wallet top-up capture ' || p_capture_id ||
      case when v_repay > 0 then '; repaid ' || v_repay::text || ' outstanding coins' else '' end
    );
  end if;

  update public.wallet_topup_orders
  set status = 'completed', provider_capture_id = p_capture_id,
      credited_at = now(), updated_at = now()
  where id = v_order.id;
  return query select v_balance, false;
end;
$$;

-- Promotional credits also repay outstanding debt before becoming spendable.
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
  v_debt bigint := 0;
  v_repay bigint := 0;
  v_net_credit bigint;
begin
  if auth.uid() is null or not public.is_tikora_admin() then
    raise exception 'Administrator access required';
  end if;
  if p_user_id is null or p_coins is null or p_coins <= 0 or p_coins > 100000000
     or p_idempotency_key is null then
    raise exception 'Invalid promotional coin credit';
  end if;
  select user_id, amount into v_existing_user, v_existing_amount
  from public.wallet_transactions where idempotency_key = p_idempotency_key;
  if found then
    if v_existing_user <> p_user_id or v_existing_amount <> p_coins then
      raise exception 'Idempotency key was already used for a different credit';
    end if;
    select coins into v_balance from public.wallets where user_id = p_user_id;
    return coalesce(v_balance, 0);
  end if;

  select outstanding_coins into v_debt
  from public.wallet_coin_reversal_debts where user_id = p_user_id for update;
  if found then
    v_repay := least(v_debt, p_coins);
    update public.wallet_coin_reversal_debts
    set outstanding_coins = outstanding_coins - v_repay, updated_at = now()
    where user_id = p_user_id;
  end if;
  v_net_credit := p_coins - v_repay;

  update public.wallets
  set coins = coins + v_net_credit,
      promotional_coins = promotional_coins + v_net_credit,
      updated_at = now()
  where user_id = p_user_id
  returning coins into v_balance;
  if v_balance is null then raise exception 'Wallet was not initialized'; end if;

  insert into public.wallet_transactions(
    user_id, transaction_type, amount, note, idempotency_key
  ) values (
    p_user_id, 'promotional_credit', p_coins,
    left(coalesce(p_note, 'Promotional reward'), 240), p_idempotency_key
  );
  return v_balance;
end;
$$;
revoke all on function public.credit_tikora_promotional_coins(uuid,bigint,uuid,text) from public, anon;
grant execute on function public.credit_tikora_promotional_coins(uuid,bigint,uuid,text) to authenticated;

-- Admin confirmation of a refund/lost dispute triggers the same idempotent coin reversal.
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
  perform public.require_tikora_admin();
  if p_status not in ('opened','under_review','won','lost','refunded','reversed','closed') then
    raise exception 'Invalid financial case status';
  end if;
  update public.wallet_financial_cases
  set status = p_status,
      reason = case when nullif(trim(p_note), '') is null then reason
        else left(coalesce(reason || E'\n', '') || trim(p_note), 1000) end,
      updated_at = now()
  where id = p_case_id
  returning * into v_case;
  if not found then raise exception 'Financial case was not found'; end if;

  if v_case.topup_order_id is not null and v_case.coins_affected > 0
     and (p_status = 'refunded' or p_status = 'reversed' or
       (p_status = 'lost' and v_case.case_type in ('dispute','chargeback'))) then
    perform public.reverse_tikora_wallet_topup(
      v_case.topup_order_id,
      'admin-case:' || v_case.id::text,
      v_case.id,
      v_case.coins_affected,
      case when v_case.case_type = 'refund' then 'refund' else 'chargeback' end
    );
  end if;

  insert into public.wallet_financial_audit(actor_user_id, case_id, order_id, action, details)
  values (auth.uid(), v_case.id, v_case.topup_order_id, 'financial_case_' || p_status,
    jsonb_build_object('provider', v_case.provider, 'provider_case_id', v_case.provider_case_id, 'note', p_note));
  return true;
end;
$$;
revoke all on function public.admin_update_wallet_financial_case(uuid,text,text) from public, anon;
grant execute on function public.admin_update_wallet_financial_case(uuid,text,text) to authenticated;

commit;
