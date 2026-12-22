-- Admin promotional coin reserve and direct gifting tools.
begin;

create table if not exists public.admin_direct_gift_events (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.profiles(id),
  recipient_id uuid not null references public.profiles(id),
  gift_id text not null references public.gifts(id),
  quantity integer not null check (quantity between 1 and 100),
  coins_spent bigint not null check (coins_spent > 0),
  admin_note text,
  created_at timestamptz not null default now(),
  constraint admin_direct_gift_not_self check (sender_id <> recipient_id)
);
create index if not exists admin_direct_gift_events_recipient_created_idx
  on public.admin_direct_gift_events(recipient_id, created_at desc);
create index if not exists admin_direct_gift_events_sender_created_idx
  on public.admin_direct_gift_events(sender_id, created_at desc);
alter table public.admin_direct_gift_events enable row level security;
revoke all on public.admin_direct_gift_events from anon, authenticated;

create or replace function public.admin_search_gift_recipients(
  p_search text default null,
  p_status text default 'active',
  p_limit integer default 50,
  p_offset integer default 0
)
returns table (
  user_id uuid,
  username text,
  display_name text,
  avatar_url text,
  account_status text,
  admin_role text,
  created_at timestamptz,
  wallet_coins bigint
)
language plpgsql
stable
security definer
set search_path = ''
set row_security = 'off'
as $$
begin
  perform public.require_tikora_admin();
  if p_status not in ('all','active','deactivated','banned') then
    raise exception 'Invalid account status filter';
  end if;
  return query
  select p.id, p.username, p.display_name, p.avatar_url,
    coalesce(l.status,'active'), a.role, p.created_at, coalesce(w.coins,0)
  from public.profiles p
  left join public.account_lifecycle l on l.user_id=p.id
  left join public.tikora_admins a on a.user_id=p.id
  left join public.wallets w on w.user_id=p.id
  left join auth.users u on u.id=p.id
  where (p_status='all' or coalesce(l.status,'active')=p_status)
    and (
      nullif(btrim(p_search),'') is null
      or coalesce(p.username,'') ilike '%'||btrim(p_search)||'%'
      or coalesce(p.display_name,'') ilike '%'||btrim(p_search)||'%'
      or coalesce(u.email,'') ilike '%'||btrim(p_search)||'%'
    )
  order by p.created_at desc
  limit least(greatest(coalesce(p_limit,50),1),100)
  offset greatest(coalesce(p_offset,0),0);
end;
$$;
revoke all on function public.admin_search_gift_recipients(text,text,integer,integer) from public, anon;
grant execute on function public.admin_search_gift_recipients(text,text,integer,integer) to authenticated;

create or replace function public.admin_refill_promotional_coin_reserve()
returns table (coins bigint, promotional_coins bigint, credited bigint)
language plpgsql
security definer
set search_path = ''
set row_security = 'off'
as $$
declare
  v_admin_id uuid := auth.uid();
  v_role text;
  v_username text;
  v_delta bigint;
  v_balance bigint;
  v_promotional bigint;
begin
  perform public.require_tikora_admin();
  select a.role, p.username into v_role, v_username
  from public.tikora_admins a
  join public.profiles p on p.id=a.user_id
  where a.user_id=v_admin_id;
  if v_role <> 'super_admin' or v_username <> 'tikora.administrator' then
    raise exception 'Only the official Tikora Super Admin account can refill its promotional coin reserve'
      using errcode='42501';
  end if;

  insert into public.wallets(user_id, coins, purchased_coins, promotional_coins)
  values (v_admin_id, 0, 0, 0)
  on conflict (user_id) do nothing;

  select greatest(0, 1000000000000000::bigint - w.promotional_coins)
    into v_delta
  from public.wallets w where w.user_id=v_admin_id for update;

  if v_delta > 0 then
    update public.wallets
    set coins=coins+v_delta,
        promotional_coins=promotional_coins+v_delta,
        updated_at=now()
    where user_id=v_admin_id
    returning wallets.coins, wallets.promotional_coins into v_balance, v_promotional;

    insert into public.wallet_transactions(user_id, transaction_type, amount, note)
    values (v_admin_id, 'promotional_credit', v_delta,
      'Refilled official Tikora Admin promotional coin reserve to 1000000000000000 coins');

    insert into public.tikora_admin_audit_log(actor_user_id, action, target_user_id, details)
    values (v_admin_id, 'promotional_coin_reserve_refilled', v_admin_id,
      jsonb_build_object('credited',v_delta,'promotional_balance',v_promotional,'reserve_limit',1000000000000000));
  else
    select w.coins,w.promotional_coins into v_balance,v_promotional
    from public.wallets w where w.user_id=v_admin_id;
  end if;

  return query select v_balance,v_promotional,coalesce(v_delta,0);
end;
$$;
revoke all on function public.admin_refill_promotional_coin_reserve() from public, anon;
grant execute on function public.admin_refill_promotional_coin_reserve() to authenticated;

create or replace function public.admin_send_direct_gift(
  p_recipient_id uuid,
  p_gift_id text,
  p_quantity integer default 1,
  p_note text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
set row_security = 'off'
as $$
declare
  v_sender_id uuid := auth.uid();
  v_role text;
  v_username text;
  v_recipient_status text;
  v_cost integer;
  v_gift_name text;
  v_total bigint;
  v_remaining bigint;
  v_promotional bigint;
  v_event_id uuid;
  v_sender_name text;
begin
  perform public.require_tikora_admin();
  select a.role,p.username,p.display_name
    into v_role,v_username,v_sender_name
  from public.tikora_admins a
  join public.profiles p on p.id=a.user_id
  where a.user_id=v_sender_id;
  if v_role <> 'super_admin' or v_username <> 'tikora.administrator' then
    raise exception 'Only the official Tikora Super Admin account can send official gifts'
      using errcode='42501';
  end if;
  if p_recipient_id is null or p_recipient_id=v_sender_id then
    raise exception 'Choose a different recipient';
  end if;
  if p_quantity is null or p_quantity < 1 or p_quantity > 100 then
    raise exception 'Gift quantity must be between 1 and 100';
  end if;

  select coalesce(l.status,'active') into v_recipient_status
  from public.profiles p
  left join public.account_lifecycle l on l.user_id=p.id
  where p.id=p_recipient_id
  for update of p;
  if not found then raise exception 'Recipient account was not found'; end if;
  if v_recipient_status <> 'active' or not public.is_tikora_account_active(p_recipient_id) then
    raise exception 'Gifts can only be sent to active Tikora accounts';
  end if;

  select g.coin_cost,g.name into v_cost,v_gift_name
  from public.gifts g where g.id=p_gift_id and g.active=true;
  if v_cost is null then raise exception 'Gift is unavailable'; end if;
  v_total := v_cost::bigint * p_quantity::bigint;

  update public.wallets
  set coins=coins-v_total, promotional_coins=promotional_coins-v_total, updated_at=now()
  where user_id=v_sender_id and promotional_coins>=v_total
  returning wallets.coins,wallets.promotional_coins into v_remaining,v_promotional;
  if v_remaining is null then raise exception 'Insufficient promotional coin reserve'; end if;

  insert into public.admin_direct_gift_events(sender_id,recipient_id,gift_id,quantity,coins_spent,admin_note)
  values(v_sender_id,p_recipient_id,p_gift_id,p_quantity,v_total,nullif(left(btrim(coalesce(p_note,'')),240),'' ))
  returning id into v_event_id;

  insert into public.wallet_transactions(user_id,transaction_type,amount,reference_id,note)
  values(v_sender_id,'gift_spend',-v_total,v_event_id,
    'Official Tikora gift: '||p_quantity||' x '||v_gift_name);

  insert into public.user_notifications(user_id,notification_type,title,body,reference_id)
  values(p_recipient_id,'admin_gift','You received a gift from Tikora',
    coalesce(v_sender_name,'Tikora Administrator')||' sent you '||p_quantity||' x '||v_gift_name||'.',
    v_event_id);

  insert into public.tikora_admin_audit_log(actor_user_id,action,target_user_id,target_record_id,details)
  values(v_sender_id,'official_gift_sent',p_recipient_id,v_event_id,
    jsonb_build_object('gift_id',p_gift_id,'gift_name',v_gift_name,'quantity',p_quantity,
      'coins_spent',v_total,'coins_remaining',v_remaining,'admin_note',nullif(left(btrim(coalesce(p_note,'')),240),'')));

  return jsonb_build_object(
    'event_id',v_event_id,'gift_name',v_gift_name,'quantity',p_quantity,
    'coins_spent',v_total,'coins_remaining',v_remaining,'promotional_coins_remaining',v_promotional
  );
end;
$$;
revoke all on function public.admin_send_direct_gift(uuid,text,integer,text) from public, anon;
grant execute on function public.admin_send_direct_gift(uuid,text,integer,text) to authenticated;

-- Provision the official administrator account with a one-quadrillion promotional reserve.
do $$
declare
  v_admin_id uuid;
  v_delta bigint;
  v_promotional bigint;
begin
  select p.id into v_admin_id
  from public.profiles p
  join public.tikora_admins a on a.user_id=p.id
  where p.username='tikora.administrator' and a.role='super_admin'
  limit 1;

  if v_admin_id is not null then
    insert into public.wallets(user_id,coins,purchased_coins,promotional_coins)
    values(v_admin_id,0,0,0)
    on conflict(user_id) do nothing;

    select greatest(0,1000000000000000::bigint-w.promotional_coins)
      into v_delta from public.wallets w where w.user_id=v_admin_id for update;

    if v_delta>0 then
      update public.wallets
      set coins=coins+v_delta,promotional_coins=promotional_coins+v_delta,updated_at=now()
      where user_id=v_admin_id
      returning promotional_coins into v_promotional;

      insert into public.wallet_transactions(user_id,transaction_type,amount,note)
      values(v_admin_id,'promotional_credit',v_delta,
        'Initial official Tikora Admin promotional coin reserve (1000000000000000 coins)');

      insert into public.tikora_admin_audit_log(actor_user_id,action,target_user_id,details)
      values(v_admin_id,'promotional_coin_reserve_provisioned',v_admin_id,
        jsonb_build_object('credited',v_delta,'promotional_balance',v_promotional,'reserve_limit',1000000000000000));
    end if;
  end if;
end;
$$;

commit;
