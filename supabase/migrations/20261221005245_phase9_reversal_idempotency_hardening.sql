-- Phase 9: ensure reversal idempotency references cannot collide across cases.
begin;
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
  for update;
  if found then
    if v_existing.order_id <> p_order_id or v_existing.user_id <> v_order.user_id then
      raise exception 'Reversal case reference does not match the original order';
    end if;
    return jsonb_build_object(
      'already_processed', true,
      'coins_reversed', v_existing.coins_reversed,
      'debt_added', v_existing.debt_added
    );
  end if;

  select * into v_existing
  from public.wallet_reversal_events
  where provider = v_order.provider
    and payment_environment = v_order.payment_environment
    and provider_event_id = p_provider_event_id
  for update;
  if found then
    if v_existing.order_id <> p_order_id or v_existing.user_id <> v_order.user_id
       or v_existing.case_id is distinct from p_case_id then
      raise exception 'Reversal event ID was already used for a different case or order';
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
commit;
