-- GameWave gifts reuse TIKORA's existing gift catalogue, wallet and coin ledger.
-- The event ledger is room-scoped so LIVE room foreign keys and accounting stay unchanged.

begin;

create table if not exists public.gamewave_room_gift_events (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.gamewave_rooms(id) on delete cascade,
  sender_user_id uuid not null references auth.users(id) on delete restrict,
  sender_display_name text not null,
  recipient_user_id uuid not null references auth.users(id) on delete restrict,
  recipient_display_name text not null,
  gift_id text not null references public.gifts(id) on delete restrict,
  gift_name text not null,
  gift_emoji text not null default '🎁',
  animation_key text not null default 'gift-pop',
  gift_asset_type text check (gift_asset_type is null or gift_asset_type in ('2d','3d','cinematic','fullscreen')),
  gift_asset_url text,
  quantity integer not null check (quantity between 1 and 100),
  coins_spent bigint not null check (coins_spent > 0),
  combo_count integer not null default 1 check (combo_count between 1 and 10000),
  idempotency_key uuid not null,
  created_at timestamptz not null default now(),
  constraint gamewave_room_gift_sender_recipient_different check (sender_user_id <> recipient_user_id),
  constraint gamewave_room_gift_sender_idempotency_unique unique (sender_user_id, idempotency_key)
);

create index if not exists gamewave_room_gift_events_room_created_idx
  on public.gamewave_room_gift_events(room_id, created_at desc, id desc);
create index if not exists gamewave_room_gift_events_recipient_created_idx
  on public.gamewave_room_gift_events(recipient_user_id, created_at desc);
create index if not exists gamewave_room_gift_events_sender_created_idx
  on public.gamewave_room_gift_events(sender_user_id, created_at desc);

create table if not exists public.gamewave_room_creator_gift_earnings (
  id uuid primary key default gen_random_uuid(),
  gift_event_id uuid not null unique references public.gamewave_room_gift_events(id) on delete cascade,
  creator_user_id uuid not null references auth.users(id) on delete restrict,
  room_id uuid not null references public.gamewave_rooms(id) on delete cascade,
  gross_gift_coins bigint not null check (gross_gift_coins > 0),
  settlement_status text not null default 'gross_recorded'
    check (settlement_status in ('gross_recorded','policy_pending','settled','reversed')),
  created_at timestamptz not null default now()
);

create index if not exists gamewave_room_creator_gift_earnings_creator_created_idx
  on public.gamewave_room_creator_gift_earnings(creator_user_id, created_at desc);

alter table public.gamewave_room_gift_events enable row level security;
alter table public.gamewave_room_creator_gift_earnings enable row level security;
revoke all on table public.gamewave_room_gift_events from public, anon, authenticated;
revoke all on table public.gamewave_room_creator_gift_earnings from public, anon, authenticated;
grant select on table public.gamewave_room_gift_events to authenticated;
grant select on table public.gamewave_room_creator_gift_earnings to authenticated;
grant select, insert, update, delete on table public.gamewave_room_gift_events to service_role;
grant select, insert, update, delete on table public.gamewave_room_creator_gift_earnings to service_role;

drop policy if exists gamewave_room_gift_events_select_active_member
  on public.gamewave_room_gift_events;
create policy gamewave_room_gift_events_select_active_member
  on public.gamewave_room_gift_events
  for select to authenticated
  using (
    exists (
      select 1
      from public.gamewave_room_members m
      join public.gamewave_rooms r on r.id = m.room_id
      where m.room_id = gamewave_room_gift_events.room_id
        and m.user_id = (select auth.uid())
        and m.state = 'connected'
        and r.status in ('open','playing')
    )
  );

drop policy if exists gamewave_room_creator_gift_earnings_select_self
  on public.gamewave_room_creator_gift_earnings;
create policy gamewave_room_creator_gift_earnings_select_self
  on public.gamewave_room_creator_gift_earnings
  for select to authenticated
  using (creator_user_id = (select auth.uid()));

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'gamewave_room_gift_events'
  ) then
    alter publication supabase_realtime add table public.gamewave_room_gift_events;
  end if;
end
$$;

create or replace function gamewave_private.gamewave_send_room_gift(
  p_room_id uuid,
  p_recipient_user_id uuid,
  p_gift_id text,
  p_quantity integer,
  p_idempotency_key uuid
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, gamewave_private, public, auth, pg_temp
set row_security = off
as $$
declare
  v_actor uuid := auth.uid();
  v_room_status text;
  v_sender_role text;
  v_recipient_role text;
  v_gift_name text;
  v_gift_emoji text;
  v_coin_cost integer;
  v_animation_key text;
  v_combo_window integer;
  v_asset_type text;
  v_asset_url text;
  v_sender_name text;
  v_recipient_name text;
  v_total bigint;
  v_wallet_balance bigint;
  v_previous_combo integer;
  v_combo_count integer;
  v_event public.gamewave_room_gift_events%rowtype;
begin
  if v_actor is null then
    raise exception 'authentication_required' using errcode = '28000';
  end if;
  if p_room_id is null or p_recipient_user_id is null or p_gift_id is null
     or p_quantity is null or p_quantity < 1 or p_quantity > 100
     or p_idempotency_key is null then
    raise exception 'invalid_gamewave_gift_input' using errcode = '22023';
  end if;
  if p_recipient_user_id = v_actor then
    raise exception 'cannot_gift_yourself' using errcode = '22023';
  end if;

  -- Serializes retries using the same idempotency key before touching the wallet.
  perform pg_advisory_xact_lock(hashtextextended('gamewave-gift:' || v_actor::text || ':' || p_idempotency_key::text, 0));

  select * into v_event
  from public.gamewave_room_gift_events
  where sender_user_id = v_actor and idempotency_key = p_idempotency_key;

  if found then
    if v_event.room_id <> p_room_id
       or v_event.recipient_user_id <> p_recipient_user_id
       or v_event.gift_id <> p_gift_id
       or v_event.quantity <> p_quantity then
      raise exception 'idempotency_key_reused_with_different_gift' using errcode = '22023';
    end if;
    select w.coins into v_wallet_balance
    from public.wallets w where w.user_id = v_actor;
    return jsonb_build_object(
      'event_id',v_event.id,'gift_name',v_event.gift_name,'gift_emoji',v_event.gift_emoji,
      'gift_asset_type',v_event.gift_asset_type,'gift_asset_url',v_event.gift_asset_url,
      'coins_spent',v_event.coins_spent,'coins_remaining',coalesce(v_wallet_balance,0),
      'quantity',v_event.quantity,'combo_count',v_event.combo_count,'idempotent_replay',true
    );
  end if;

  select r.status, sender.role, recipient.role
    into v_room_status, v_sender_role, v_recipient_role
  from public.gamewave_rooms r
  join public.gamewave_room_members sender
    on sender.room_id = r.id and sender.user_id = v_actor and sender.state = 'connected'
  join public.gamewave_room_members recipient
    on recipient.room_id = r.id and recipient.user_id = p_recipient_user_id and recipient.state = 'connected'
  where r.id = p_room_id
  for update of r, sender, recipient;

  if not found or v_room_status not in ('open','playing')
     or v_sender_role not in ('host','player','spectator')
     or v_recipient_role not in ('host','player','spectator') then
    raise exception 'active_gamewave_room_membership_required' using errcode = '42501';
  end if;

  select g.name, g.emoji, g.coin_cost, g.animation_key, g.combo_window_seconds
    into v_gift_name, v_gift_emoji, v_coin_cost, v_animation_key, v_combo_window
  from public.gifts g
  where g.id = p_gift_id and g.active = true;

  if not found or v_coin_cost is null or v_coin_cost < 1 then
    raise exception 'gamewave_gift_unavailable' using errcode = '22023';
  end if;

  select ga.asset_type, ga.asset_url
    into v_asset_type, v_asset_url
  from public.gift_assets ga
  where ga.gift_id = p_gift_id and ga.status = 'published'
  order by ga.updated_at desc
  limit 1;


  select coalesce(
    (select nullif(left(btrim(regexp_replace(gp.display_name, '[[:cntrl:]]', '', 'g')), 80), '')
     from public.gamewave_profiles gp where gp.user_id = v_actor),
    (select nullif(left(btrim(regexp_replace(coalesce(u.raw_user_meta_data->>'display_name',u.raw_user_meta_data->>'full_name',u.raw_user_meta_data->>'name',u.raw_user_meta_data->>'username',''), '[[:cntrl:]]','','g')),80),'')
     from auth.users u where u.id = v_actor),
    'Player'
  ) into v_sender_name;

  select coalesce(
    (select nullif(left(btrim(regexp_replace(gp.display_name, '[[:cntrl:]]', '', 'g')), 80), '')
     from public.gamewave_profiles gp where gp.user_id = p_recipient_user_id),
    (select nullif(left(btrim(regexp_replace(coalesce(u.raw_user_meta_data->>'display_name',u.raw_user_meta_data->>'full_name',u.raw_user_meta_data->>'name',u.raw_user_meta_data->>'username',''), '[[:cntrl:]]','','g')),80),'')
     from auth.users u where u.id = p_recipient_user_id),
    'Player'
  ) into v_recipient_name;

  v_total := v_coin_cost::bigint * p_quantity::bigint;
  if v_total <= 0 or v_total > 9223372036854775807 then
    raise exception 'invalid_gift_total' using errcode = '22003';
  end if;

  -- Debit happens inside this transaction; TIKORA's existing wallet bucket trigger
  -- preserves purchased/promotional coin accounting and rejects negative balances.
  update public.wallets
  set coins = coins - v_total, updated_at = now()
  where user_id = v_actor and coins >= v_total
  returning coins into v_wallet_balance;

  if v_wallet_balance is null then
    raise exception 'insufficient_coin_balance_or_wallet_not_initialized' using errcode = '23514';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(
    p_room_id::text || ':' || v_actor::text || ':' || p_recipient_user_id::text || ':' || p_gift_id, 0
  ));

  select e.combo_count into v_previous_combo
  from public.gamewave_room_gift_events e
  where e.room_id = p_room_id
    and e.sender_user_id = v_actor
    and e.recipient_user_id = p_recipient_user_id
    and e.gift_id = p_gift_id
    and e.created_at > now() - make_interval(secs => greatest(1,least(v_combo_window,30)))
  order by e.created_at desc
  limit 1;

  v_combo_count := case when v_previous_combo is null then 1 else least(v_previous_combo + 1,10000) end;

  insert into public.gamewave_room_gift_events(
    room_id,sender_user_id,sender_display_name,recipient_user_id,recipient_display_name,
    gift_id,gift_name,gift_emoji,animation_key,gift_asset_type,gift_asset_url,
    quantity,coins_spent,combo_count,idempotency_key
  ) values (
    p_room_id,v_actor,coalesce(v_sender_name,'Player'),p_recipient_user_id,coalesce(v_recipient_name,'Player'),
    p_gift_id,v_gift_name,coalesce(nullif(v_gift_emoji,''),'🎁'),coalesce(nullif(v_animation_key,''),'gift-pop'),
    v_asset_type,v_asset_url,p_quantity,v_total,v_combo_count,p_idempotency_key
  ) returning * into v_event;

  insert into public.wallet_transactions(user_id,transaction_type,amount,reference_id,note,idempotency_key)
  values(v_actor,'gift_spend',-v_total,v_event.id,
    left('GameWave gift: '||p_quantity||' x '||v_gift_name,240),p_idempotency_key);

  insert into public.gifter_progress(user_id,xp,updated_at)
  values(v_actor,v_total,now())
  on conflict(user_id) do update
  set xp=public.gifter_progress.xp+excluded.xp,updated_at=now();

  insert into public.gamewave_room_creator_gift_earnings(gift_event_id,creator_user_id,room_id,gross_gift_coins)
  values(v_event.id,p_recipient_user_id,p_room_id,v_total);

  insert into public.gamewave_audit_events(room_id,actor_user_id,event_type,details)
  values(p_room_id,v_actor,'room.gift_sent',jsonb_build_object(
    'gift_event_id',v_event.id,'recipient_user_id',p_recipient_user_id,
    'gift_id',p_gift_id,'quantity',p_quantity,'coins_spent',v_total
  ));

  return jsonb_build_object(
    'event_id',v_event.id,'gift_name',v_gift_name,'gift_emoji',coalesce(v_gift_emoji,'🎁'),
    'gift_asset_type',v_asset_type,'gift_asset_url',v_asset_url,
    'coins_spent',v_total,'coins_remaining',v_wallet_balance,
    'quantity',p_quantity,'combo_count',v_combo_count,'idempotent_replay',false
  );
end;
$$;

revoke all on function gamewave_private.gamewave_send_room_gift(uuid,uuid,text,integer,uuid)
  from public, anon;
grant execute on function gamewave_private.gamewave_send_room_gift(uuid,uuid,text,integer,uuid)
  to authenticated;

create or replace function gamewave_private.gamewave_list_room_gift_recipients(
  p_room_id uuid
)
returns table(user_id uuid, role text, display_name text, avatar_url text)
language plpgsql
security definer
set search_path = pg_catalog, gamewave_private, public, auth, pg_temp
set row_security = off
as $$
declare
  v_actor uuid := auth.uid();
begin
  if v_actor is null then
    raise exception 'authentication_required' using errcode = '28000';
  end if;
  if not exists (
    select 1 from public.gamewave_room_members m
    join public.gamewave_rooms r on r.id=m.room_id
    where m.room_id=p_room_id and m.user_id=v_actor and m.state='connected'
      and r.status in ('open','playing')
  ) then
    raise exception 'active_gamewave_room_membership_required' using errcode = '42501';
  end if;

  return query
  select
    m.user_id,
    m.role,
    coalesce(
      nullif(left(btrim(regexp_replace(coalesce(gp.display_name,u.raw_user_meta_data->>'display_name',u.raw_user_meta_data->>'full_name',u.raw_user_meta_data->>'name',u.raw_user_meta_data->>'username',''), '[[:cntrl:]]','','g')),40),''),
      'GameWave player'
    ) as display_name,
    case when gp.avatar_url ~ '^https://' then gp.avatar_url else null end as avatar_url
  from public.gamewave_room_members m
  join public.gamewave_rooms r on r.id=m.room_id
  left join public.gamewave_profiles gp on gp.user_id=m.user_id
  left join auth.users u on u.id=m.user_id
  where m.room_id=p_room_id
    and m.state='connected'
    and m.user_id<>v_actor
    and r.status in ('open','playing')
  order by case m.role when 'host' then 0 when 'player' then 1 else 2 end,
           coalesce(gp.display_name,u.raw_user_meta_data->>'display_name','') asc;
end;
$$;

revoke all on function gamewave_private.gamewave_list_room_gift_recipients(uuid)
  from public, anon;
grant execute on function gamewave_private.gamewave_list_room_gift_recipients(uuid)
  to authenticated;

create or replace function public.gamewave_list_room_gift_recipients(
  p_room_id uuid
)
returns table(user_id uuid, role text, display_name text, avatar_url text)
language sql
security invoker
set search_path = pg_catalog, gamewave_private, pg_temp
as $$
  select * from gamewave_private.gamewave_list_room_gift_recipients(p_room_id);
$$;

revoke all on function public.gamewave_list_room_gift_recipients(uuid)
  from public, anon;
grant execute on function public.gamewave_list_room_gift_recipients(uuid)
  to authenticated;

create or replace function public.gamewave_send_room_gift(
  p_room_id uuid,
  p_recipient_user_id uuid,
  p_gift_id text,
  p_quantity integer,
  p_idempotency_key uuid
)
returns jsonb
language sql
security invoker
set search_path = pg_catalog, gamewave_private, pg_temp
as $$
  select gamewave_private.gamewave_send_room_gift(
    p_room_id,p_recipient_user_id,p_gift_id,p_quantity,p_idempotency_key
  );
$$;

revoke all on function public.gamewave_send_room_gift(uuid,uuid,text,integer,uuid)
  from public, anon;
grant execute on function public.gamewave_send_room_gift(uuid,uuid,text,integer,uuid)
  to authenticated;

comment on table public.gamewave_room_gift_events is
  'Room-scoped gift events for GameWave. Uses TIKORA gifts catalogue and wallet; no LIVE room foreign-key coupling.';

commit;
