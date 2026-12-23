-- Atomic, replay-safe multi-recipient LIVE gifting.
-- One debit and all gift events commit together, or none of them do.
begin;

create table if not exists public.team_gift_requests (
  idempotency_key uuid primary key,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  payload_hash text not null check (payload_hash ~ '^[a-f0-9]{32}$'),
  result jsonb,
  created_at timestamptz not null default now()
);
alter table public.team_gift_requests enable row level security;
revoke all on public.team_gift_requests from public, anon, authenticated;
grant select, insert, update on public.team_gift_requests to service_role;

create or replace function public.send_team_gift(
  p_room_id uuid,
  p_recipient_ids uuid[],
  p_gift_id text,
  p_quantity integer,
  p_idempotency_key uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
set row_security = 'off'
as $$
declare
  v_sender_id uuid := auth.uid();
  v_host_id uuid;
  v_room_gifts_enabled boolean;
  v_recipient_id uuid;
  v_recipient_allows_gifts boolean;
  v_recipient_sender_policy text;
  v_cost integer;
  v_total bigint;
  v_gift_name text;
  v_animation_key text;
  v_combo_window integer;
  v_event_id uuid;
  v_event_ids uuid[] := array[]::uuid[];
  v_remaining bigint;
  v_xp bigint;
  v_combo_count integer;
  v_normalized_ids uuid[];
  v_payload_hash text;
  v_request public.team_gift_requests%rowtype;
  v_result jsonb;
begin
  if v_sender_id is null then raise exception 'Authentication required'; end if;
  if not public.is_tikora_account_active(v_sender_id) then
    raise exception 'Reactivate your Tikora account before sending LIVE gifts';
  end if;
  if p_room_id is null or p_gift_id is null or p_idempotency_key is null
     or p_quantity is null or p_quantity < 1 or p_quantity > 100
     or p_recipient_ids is null
     or cardinality(p_recipient_ids) < 2 or cardinality(p_recipient_ids) > 10
     or array_position(p_recipient_ids, null) is not null then
    raise exception 'Choose 2 to 10 recipients, a gift, a quantity from 1 to 100, and a request key';
  end if;
  if (select count(distinct u.recipient_id) from unnest(p_recipient_ids) as u(recipient_id))
       <> cardinality(p_recipient_ids) then
    raise exception 'Each recipient can only appear once';
  end if;
  select array_agg(recipient_id order by recipient_id)
    into v_normalized_ids
  from unnest(p_recipient_ids) as recipient_id;

  v_payload_hash := md5(
    p_room_id::text || '|' || p_gift_id || '|' || p_quantity::text || '|' ||
    array_to_string(v_normalized_ids, ',')
  );

  insert into public.team_gift_requests(idempotency_key, sender_id, payload_hash)
  values (p_idempotency_key, v_sender_id, v_payload_hash)
  on conflict (idempotency_key) do nothing;

  select * into v_request
  from public.team_gift_requests
  where idempotency_key = p_idempotency_key
  for update;

  if v_request.sender_id <> v_sender_id or v_request.payload_hash <> v_payload_hash then
    raise exception 'This request key was already used for a different gift request';
  end if;
  if v_request.result is not null then
    return v_request.result;
  end if;

  select host_id, gifts_enabled
    into v_host_id, v_room_gifts_enabled
  from public.live_rooms
  where id = p_room_id and status = 'live'
  for share;
  if v_host_id is null then raise exception 'LIVE room is not active'; end if;
  if not public.can_view_tikora_live_room(p_room_id) then
    raise exception 'You are not allowed to view this LIVE';
  end if;
  if not coalesce(v_room_gifts_enabled, true) then
    raise exception 'The LIVE host has paused gifting in this room';
  end if;

  for v_recipient_id in
    select u.recipient_id from unnest(v_normalized_ids) as u(recipient_id) order by u.recipient_id
  loop
    if v_recipient_id = v_sender_id then
      raise exception 'You cannot send a team gift to yourself';
    end if;
    if not (
      exists (select 1 from public.live_participants
        where room_id = p_room_id and user_id = v_recipient_id)
      or exists (select 1 from public.live_guest_participants
        where room_id = p_room_id and user_id = v_recipient_id)
    ) then
      raise exception 'Every recipient must be an active participant in this LIVE';
    end if;
    if not public.is_tikora_account_active(v_recipient_id) then
      raise exception 'A selected recipient is not currently accepting LIVE gifts';
    end if;
    if public.is_tikora_user_blocked(v_recipient_id) then
      raise exception 'Gifting is unavailable for one or more selected account relationships';
    end if;

    select allow_gifts, sender_policy
      into v_recipient_allows_gifts, v_recipient_sender_policy
    from public.tikora_gifting_preferences
    where user_id = v_recipient_id
    for share;
    if not found then
      v_recipient_allows_gifts := true;
      v_recipient_sender_policy := 'everyone';
    end if;
    if not v_recipient_allows_gifts then
      raise exception 'A selected creator is not accepting LIVE gifts';
    end if;
    if v_recipient_sender_policy = 'followers' and not exists (
      select 1 from public.follows
      where follower_id = v_sender_id and followed_id = v_recipient_id
    ) then
      raise exception 'A selected creator only accepts LIVE gifts from followers';
    end if;
  end loop;

  select coin_cost, name, animation_key, combo_window_seconds
    into v_cost, v_gift_name, v_animation_key, v_combo_window
  from public.gifts
  where id = p_gift_id and active = true
  for share;
  if v_cost is null or v_cost <= 0 then raise exception 'Gift is unavailable'; end if;

  v_total := v_cost::bigint * p_quantity::bigint * cardinality(v_normalized_ids)::bigint;
  if v_total <= 0 or v_total > 1000000000000 then
    raise exception 'Team gift total is outside the allowed limit';
  end if;

  update public.wallets
  set coins = coins - v_total, updated_at = now()
  where user_id = v_sender_id and coins >= v_total
  returning coins into v_remaining;
  if v_remaining is null then
    raise exception 'Insufficient coin balance or wallet not initialized';
  end if;

  for v_recipient_id in
    select recipient_id from unnest(v_normalized_ids) as recipient_id order by recipient_id
  loop
    insert into public.gift_combo_sessions(
      room_id, sender_id, recipient_id, gift_id, combo_count, combo_window_seconds, last_sent_at
    )
    values (p_room_id, v_sender_id, v_recipient_id, p_gift_id, 1, v_combo_window, now())
    on conflict (room_id, sender_id, recipient_id, gift_id)
    do update set
      combo_count = case
        when public.gift_combo_sessions.last_sent_at >= now()
          - make_interval(secs => public.gift_combo_sessions.combo_window_seconds)
        then least(public.gift_combo_sessions.combo_count + 1, 10000)
        else 1
      end,
      combo_window_seconds = excluded.combo_window_seconds,
      last_sent_at = now()
    returning combo_count into v_combo_count;

    insert into public.gift_events(
      room_id, sender_id, recipient_id, gift_id, quantity, coins_spent, combo_count, animation_key
    )
    values (
      p_room_id, v_sender_id, v_recipient_id, p_gift_id, p_quantity,
      v_cost::bigint * p_quantity::bigint, v_combo_count, v_animation_key
    )
    returning id into v_event_id;
    v_event_ids := array_append(v_event_ids, v_event_id);

    insert into public.league_scores(user_id, cycle_start, points)
    values (v_recipient_id, date_trunc('week', now())::date, v_cost::bigint * p_quantity::bigint)
    on conflict (user_id, cycle_start)
    do update set
      points = public.league_scores.points + excluded.points,
      updated_at = now();
  end loop;

  insert into public.wallet_transactions(
    user_id, transaction_type, amount, reference_id, note, idempotency_key
  )
  values (
    v_sender_id, 'gift_spend', -v_total, v_event_ids[1],
    left('Team gift: ' || p_quantity || ' x ' || v_gift_name ||
      ' to ' || cardinality(v_normalized_ids)::text || ' LIVE participants', 240),
    p_idempotency_key
  );

  insert into public.gifter_progress(user_id, xp, updated_at)
  values (v_sender_id, v_total, now())
  on conflict (user_id) do update
  set xp = public.gifter_progress.xp + excluded.xp,
      updated_at = now()
  returning xp into v_xp;

  v_result := jsonb_build_object(
    'event_ids', to_jsonb(v_event_ids),
    'gift_name', v_gift_name,
    'recipient_ids', to_jsonb(v_normalized_ids),
    'recipient_count', cardinality(v_normalized_ids),
    'quantity_per_recipient', p_quantity,
    'coins_spent', v_total,
    'coins_remaining', v_remaining,
    'gifter_xp', v_xp,
    'animation_key', v_animation_key
  );

  update public.team_gift_requests
  set result = v_result
  where idempotency_key = p_idempotency_key;

  return v_result;
end;
$$;

revoke all on function public.send_team_gift(uuid,uuid[],text,integer,uuid) from public, anon;
grant execute on function public.send_team_gift(uuid,uuid[],text,integer,uuid) to authenticated;

commit;
