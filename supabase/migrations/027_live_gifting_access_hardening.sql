-- Harden LIVE gift authorization without creating a second gifting ledger.
-- Migration 025 introduced account lifecycle checks; this migration enforces them
-- inside the existing send_gift transaction and validates private/follower room access.
-- Shared room locks allow concurrent gift sends while still synchronizing with
-- the host's UPDATE-based pause/resume operation.

begin;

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

  -- SHARE locks are mutually compatible between givers. The host's pause/resume
  -- RPC updates this row, so it waits for in-flight sends before taking effect.
  select host_id, gifts_enabled
    into v_host_id, v_room_gifts_enabled
  from public.live_rooms
  where id = p_room_id and status = 'live'
  for share;
  if v_host_id is null then raise exception 'LIVE room is not active'; end if;

  -- Enforce the same audience/member rules used by LIVE room reads and token flows.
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

  select allow_gifts, sender_policy
    into v_recipient_allows_gifts, v_recipient_sender_policy
  from public.tikora_gifting_preferences
  where user_id = p_recipient_id
  for share;
  if not found then
    -- The preference migration seeds existing profiles and initializes new ones.
    -- Preserve the documented permissive default if a legacy row is missing.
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

commit;
