-- Prevent gifts between accounts that have blocked one another.
-- The shared helper checks both directions and account lifecycle state.
-- Reject before any wallet debit or gift ledger write.

create or replace function public.send_gift(
  p_room_id uuid,
  p_recipient_id uuid,
  p_gift_id text,
  p_quantity integer default 1
)
returns jsonb
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_sender_id uuid := auth.uid();
  v_host_id uuid;
  v_room_gifts_enabled boolean;
  v_recipient_allows_gifts boolean;
  v_recipient_sender_policy text;
  v_cost integer;
  v_total bigint;
  v_gift_name text;
  v_animation_key text;
  v_combo_window integer;
  v_event_id uuid;
  v_remaining bigint;
  v_xp bigint;
  v_combo_count integer;
begin
  if v_sender_id is null then raise exception 'Authentication required'; end if;
  if not public.is_tikora_account_active(v_sender_id) then
    raise exception 'Reactivate your Tikora account before sending LIVE gifts';
  end if;
  if p_quantity is null or p_quantity < 1 or p_quantity > 100 then
    raise exception 'Gift quantity must be between 1 and 100';
  end if;
  if p_recipient_id is null or p_recipient_id = v_sender_id then
    raise exception 'Choose another creator to receive the gift';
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

  if not (
    exists (select 1 from public.live_participants where room_id = p_room_id and user_id = p_recipient_id)
    or exists (select 1 from public.live_guest_participants where room_id = p_room_id and user_id = p_recipient_id)
  ) then
    raise exception 'Recipient is not an active participant in this LIVE';
  end if;
  if not public.is_tikora_account_active(p_recipient_id) then
    raise exception 'This creator is not currently accepting LIVE gifts';
  end if;
  if public.is_tikora_user_blocked(p_recipient_id) then
    raise exception 'Gifting is unavailable for this account relationship';
  end if;

  select allow_gifts, sender_policy
    into v_recipient_allows_gifts, v_recipient_sender_policy
  from public.tikora_gifting_preferences
  where user_id = p_recipient_id
  for share;
  if not found then
    v_recipient_allows_gifts := true;
    v_recipient_sender_policy := 'everyone';
  end if;
  if not v_recipient_allows_gifts then
    raise exception 'This creator is not accepting LIVE gifts';
  end if;
  if v_recipient_sender_policy = 'followers' and not exists (
    select 1
    from public.follows
    where follower_id = v_sender_id and followed_id = p_recipient_id
  ) then
    raise exception 'This creator only accepts LIVE gifts from followers';
  end if;

  select coin_cost, name, animation_key, combo_window_seconds
    into v_cost, v_gift_name, v_animation_key, v_combo_window
  from public.gifts
  where id = p_gift_id and active = true;
  if v_cost is null then raise exception 'Gift is unavailable'; end if;

  v_total := v_cost::bigint * p_quantity::bigint;

  update public.wallets
  set coins = coins - v_total, updated_at = now()
  where user_id = v_sender_id and coins >= v_total
  returning coins into v_remaining;
  if v_remaining is null then raise exception 'Insufficient coin balance or wallet not initialized'; end if;

  insert into public.gift_combo_sessions(
    room_id, sender_id, recipient_id, gift_id, combo_count, combo_window_seconds, last_sent_at
  )
  values (p_room_id, v_sender_id, p_recipient_id, p_gift_id, 1, v_combo_window, now())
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

  insert into public.gift_events (
    room_id, sender_id, recipient_id, gift_id, quantity, coins_spent, combo_count, animation_key
  )
  values (
    p_room_id, v_sender_id, p_recipient_id, p_gift_id, p_quantity, v_total, v_combo_count, v_animation_key
  )
  returning id into v_event_id;

  insert into public.wallet_transactions (user_id, transaction_type, amount, reference_id, note)
  values (v_sender_id, 'gift_spend', -v_total, v_event_id, 'Sent ' || p_quantity || ' x ' || v_gift_name);

  insert into public.gifter_progress(user_id, xp, updated_at)
  values (v_sender_id, v_total, now())
  on conflict (user_id) do update
  set xp = public.gifter_progress.xp + excluded.xp,
      updated_at = now()
  returning xp into v_xp;

  insert into public.league_scores (user_id, cycle_start, points)
  values (p_recipient_id, date_trunc('week', now())::date, v_total)
  on conflict (user_id, cycle_start)
  do update set points = public.league_scores.points + excluded.points, updated_at = now();

  return jsonb_build_object(
    'event_id', v_event_id,
    'gift_name', v_gift_name,
    'coins_spent', v_total,
    'coins_remaining', v_remaining,
    'gifter_xp', v_xp,
    'combo_count', v_combo_count,
    'animation_key', v_animation_key
  );
end;
$$;

revoke all on function public.send_gift(uuid, uuid, text, integer) from public, anon;
grant execute on function public.send_gift(uuid, uuid, text, integer) to authenticated;

create or replace function public.send_video_gift(
  p_post_id uuid,
  p_gift_id text,
  p_quantity integer default 1
)
returns jsonb
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_sender_id uuid := auth.uid();
  v_recipient_id uuid;
  v_visibility text;
  v_media_type text;
  v_coin_cost integer;
  v_gift_name text;
  v_total bigint;
  v_remaining bigint;
  v_xp bigint;
  v_event_id uuid;
begin
  if v_sender_id is null then raise exception 'Authentication required'; end if;
  if not public.is_tikora_account_active(v_sender_id) then
    raise exception 'Reactivate your Tikora account before sending video gifts';
  end if;
  if p_quantity is null or p_quantity < 1 or p_quantity > 100 then
    raise exception 'Video gift quantity must be between 1 and 100';
  end if;

  select p.author_id, p.visibility, p.media_type
    into v_recipient_id, v_visibility, v_media_type
  from public.posts p
  where p.id = p_post_id
  for update;

  if v_recipient_id is null then raise exception 'Video post was not found'; end if;
  if v_media_type is distinct from 'video' then raise exception 'Video gifts can only be sent to video posts'; end if;
  if v_recipient_id = v_sender_id then raise exception 'You cannot send a video gift to your own post'; end if;
  if not public.is_tikora_account_active(v_recipient_id) then
    raise exception 'This creator is not currently accepting video gifts';
  end if;
  if public.is_tikora_user_blocked(v_recipient_id) then
    raise exception 'Gifting is unavailable for this account relationship';
  end if;
  if v_visibility = 'private' then raise exception 'This video is not eligible to receive gifts'; end if;
  if v_visibility = 'followers' and not exists (
    select 1 from public.follows f
    where f.follower_id = v_sender_id and f.followed_id = v_recipient_id
  ) then
    raise exception 'Follow this creator before sending a gift to this video';
  end if;

  select g.coin_cost, g.name
    into v_coin_cost, v_gift_name
  from public.gifts g
  where g.id = p_gift_id and g.active = true;
  if v_coin_cost is null then raise exception 'Gift is unavailable'; end if;

  v_total := v_coin_cost::bigint * p_quantity::bigint;
  update public.wallets
  set coins = coins - v_total, updated_at = now()
  where user_id = v_sender_id and coins >= v_total
  returning coins into v_remaining;
  if v_remaining is null then raise exception 'Insufficient coin balance or wallet not initialized'; end if;

  insert into public.video_gift_events(post_id, sender_id, recipient_id, gift_id, quantity, coins_spent)
  values (p_post_id, v_sender_id, v_recipient_id, p_gift_id, p_quantity, v_total)
  returning id into v_event_id;

  insert into public.wallet_transactions(user_id, transaction_type, amount, reference_id, note)
  values (
    v_sender_id,
    'gift_spend',
    -v_total,
    v_event_id,
    'Sent video gift ' || p_quantity || ' x ' || v_gift_name
  );

  insert into public.gifter_progress(user_id, xp, updated_at)
  values (v_sender_id, v_total, now())
  on conflict (user_id) do update
    set xp = public.gifter_progress.xp + excluded.xp,
        updated_at = now()
  returning xp into v_xp;

  return jsonb_build_object(
    'event_id', v_event_id,
    'gift_name', v_gift_name,
    'coins_spent', v_total,
    'coins_remaining', v_remaining,
    'gifter_xp', v_xp
  );
end;
$$;

revoke all on function public.send_video_gift(uuid, text, integer) from public, anon;
grant execute on function public.send_video_gift(uuid, text, integer) to authenticated;
