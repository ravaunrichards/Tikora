-- LIVE gifting ledger, creator gross-gift tracking, combo windows and database-driven gift catalogue.

alter table public.gifts
  add column if not exists category text not null default 'Featured',
  add column if not exists display_order integer not null default 0,
  add column if not exists animation_key text not null default 'gift-pop',
  add column if not exists sound_key text,
  add column if not exists combo_window_seconds integer not null default 7
    check (combo_window_seconds between 1 and 30);

update public.gifts set category = 'Reactions', display_order = 10, animation_key = 'thumbs-up'
where id = 'thumbs-up';
update public.gifts set category = 'Reactions', display_order = 20, animation_key = 'flame'
where id = 'fire';
update public.gifts set category = 'Flowers', display_order = 30, animation_key = 'rose-bloom'
where id = 'rose';
update public.gifts set category = 'Hearts', display_order = 40, animation_key = 'heart-burst'
where id = 'love';
update public.gifts set category = 'Celebrations', display_order = 50, animation_key = 'rainbow'
where id = 'happy-day';
update public.gifts set category = 'Celebrations', display_order = 60, animation_key = 'pearl-shimmer'
where id = 'fancy-pearl';
update public.gifts set category = 'Awards', display_order = 70, animation_key = 'medal-spin'
where id = 'first-place';
update public.gifts set category = 'Vehicles', display_order = 80, animation_key = 'race-trail'
where id = 'lets-ride';
update public.gifts set category = 'Premium', display_order = 90, animation_key = 'gold-spark'
where id = 'gold-gummy';
update public.gifts set category = 'Luxury', display_order = 100, animation_key = 'jet-streak'
where id = 'elite-status';
update public.gifts set category = 'Luxury', display_order = 110, animation_key = 'diamond-shimmer'
where id = 'ice-diamond';
update public.gifts set category = 'Luxury', display_order = 120, animation_key = 'royal-crown'
where id = 'pure-royalty';

create index if not exists gifts_active_catalogue_idx
  on public.gifts(active, display_order, tier);

alter table public.gift_events
  add column if not exists combo_count integer not null default 1 check (combo_count between 1 and 10000),
  add column if not exists animation_key text not null default 'gift-pop';

create table if not exists public.gift_combo_sessions (
  room_id uuid not null references public.live_rooms(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  gift_id text not null references public.gifts(id),
  combo_count integer not null default 1 check (combo_count between 1 and 10000),
  combo_window_seconds integer not null default 7 check (combo_window_seconds between 1 and 30),
  last_sent_at timestamptz not null default now(),
  primary key (room_id, sender_id, recipient_id, gift_id),
  check (sender_id <> recipient_id)
);

create index if not exists gift_combo_sessions_last_sent_idx
  on public.gift_combo_sessions(room_id, last_sent_at desc);

alter table public.gift_combo_sessions enable row level security;
revoke all on public.gift_combo_sessions from anon, authenticated;

create table if not exists public.creator_gift_earnings (
  id uuid primary key default gen_random_uuid(),
  gift_event_id uuid not null unique references public.gift_events(id) on delete cascade,
  creator_id uuid not null references public.profiles(id) on delete cascade,
  room_id uuid not null references public.live_rooms(id) on delete cascade,
  gross_gift_coins bigint not null check (gross_gift_coins > 0),
  settlement_status text not null default 'gross_recorded'
    check (settlement_status in ('gross_recorded','policy_pending','settled','reversed')),
  currency_code text,
  currency_amount_minor bigint,
  created_at timestamptz not null default now(),
  check (
    (currency_code is null and currency_amount_minor is null)
    or (currency_code is not null and currency_amount_minor is not null and currency_amount_minor >= 0)
  )
);

create index if not exists creator_gift_earnings_creator_created_idx
  on public.creator_gift_earnings(creator_id, created_at desc);

alter table public.creator_gift_earnings enable row level security;
revoke all on public.creator_gift_earnings from anon, authenticated;
grant select on public.creator_gift_earnings to authenticated;

create policy "creators can read their own gross gift earnings"
on public.creator_gift_earnings for select to authenticated
using (creator_id = (select auth.uid()));

create or replace function public.record_tikora_creator_gift_earning()
returns trigger
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
begin
  insert into public.creator_gift_earnings(
    gift_event_id, creator_id, room_id, gross_gift_coins, settlement_status
  )
  values (
    new.id, new.recipient_id, new.room_id, new.coins_spent, 'gross_recorded'
  )
  on conflict (gift_event_id) do nothing;
  return new;
end;
$$;

drop trigger if exists tikora_record_creator_gift_earning on public.gift_events;
create trigger tikora_record_creator_gift_earning
after insert on public.gift_events
for each row execute function public.record_tikora_creator_gift_earning();

revoke all on function public.record_tikora_creator_gift_earning() from public, anon, authenticated;

create or replace function public.get_tikora_creator_gift_summary()
returns table(gross_gift_coins bigint, gift_count bigint)
language sql
security definer
stable
set search_path = ''
set row_security = off
as $$
  select
    coalesce(sum(e.gross_gift_coins), 0)::bigint,
    count(*)::bigint
  from public.creator_gift_earnings e
  where e.creator_id = (select auth.uid());
$$;

revoke all on function public.get_tikora_creator_gift_summary() from public, anon;
grant execute on function public.get_tikora_creator_gift_summary() to authenticated;

create table if not exists public.gifter_level_catalog (
  level smallint primary key check (level between 1 and 50),
  xp_required bigint not null unique check (xp_required >= 0),
  badge_sprite_path text not null,
  badge_sprite_column smallint not null check (badge_sprite_column between 0 and 4),
  badge_sprite_row smallint not null check (badge_sprite_row between 0 and 9)
);

insert into public.gifter_level_catalog(
  level, xp_required, badge_sprite_path, badge_sprite_column, badge_sprite_row
)
select
  level_number::smallint,
  ((level_number - 1) * 500)::bigint,
  '/assets/gifter-levels/level-badges-01-50.png',
  ((level_number - 1) % 5)::smallint,
  floor((level_number - 1) / 5.0)::smallint
from generate_series(1, 50) as level_number
on conflict (level) do update set
  xp_required = excluded.xp_required,
  badge_sprite_path = excluded.badge_sprite_path,
  badge_sprite_column = excluded.badge_sprite_column,
  badge_sprite_row = excluded.badge_sprite_row;

create table if not exists public.gifter_progress (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  xp bigint not null default 0 check (xp >= 0),
  updated_at timestamptz not null default now()
);

alter table public.gifter_progress enable row level security;
revoke all on public.gifter_progress from anon, authenticated;
grant select on public.gifter_progress to authenticated;

create policy "users can read their own gifter progress"
on public.gifter_progress for select to authenticated
using ((select auth.uid()) = user_id);

create or replace function public.initialize_tikora_gifter_progress()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.gifter_progress(user_id, xp)
  values (new.id, 0)
  on conflict (user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists tikora_initialize_gifter_progress on public.profiles;
create trigger tikora_initialize_gifter_progress
after insert on public.profiles
for each row execute function public.initialize_tikora_gifter_progress();

revoke all on function public.initialize_tikora_gifter_progress() from public, anon, authenticated;

insert into public.gifter_progress(user_id, xp)
select p.id, coalesce(sum(e.coins_spent), 0)::bigint
from public.profiles p
left join public.gift_events e on e.sender_id = p.id
group by p.id
on conflict (user_id) do update
set xp = excluded.xp,
    updated_at = now();

create table if not exists public.user_gifter_level_badges (
  user_id uuid not null references public.profiles(id) on delete cascade,
  level smallint not null references public.gifter_level_catalog(level),
  earned_at timestamptz not null default now(),
  primary key (user_id, level)
);

alter table public.gifter_level_catalog enable row level security;
alter table public.user_gifter_level_badges enable row level security;

create policy "gifter level catalogue is readable by authenticated users"
on public.gifter_level_catalog for select to authenticated using (true);
create policy "users can read earned gifter badges"
on public.user_gifter_level_badges for select to authenticated using (user_id = (select auth.uid()));

revoke all on public.gifter_level_catalog from anon, authenticated;
grant select on public.gifter_level_catalog to authenticated;
revoke all on public.user_gifter_level_badges from anon, authenticated;
grant select on public.user_gifter_level_badges to authenticated;

create or replace function public.sync_tikora_gifter_level_badges()
returns trigger
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
begin
  insert into public.user_gifter_level_badges(user_id, level)
  select new.user_id, catalog.level
  from public.gifter_level_catalog catalog
  where catalog.xp_required <= new.xp
  on conflict (user_id, level) do nothing;
  return new;
end;
$$;

drop trigger if exists tikora_sync_gifter_level_badges on public.profiles;
drop trigger if exists tikora_sync_gifter_level_badges on public.gifter_progress;
create trigger tikora_sync_gifter_level_badges
after insert or update on public.gifter_progress
for each row execute function public.sync_tikora_gifter_level_badges();

revoke all on function public.sync_tikora_gifter_level_badges() from public, anon, authenticated;

-- Recalculate the existing send-gift operation with a per-room, per-sender,
-- per-recipient and per-gift combo window. Wallet debit, gift event,
-- creator gross earnings, XP, notification and battle/goal triggers remain atomic.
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
  if p_quantity < 1 or p_quantity > 100 then raise exception 'Gift quantity must be between 1 and 100'; end if;
  if p_recipient_id is null or p_recipient_id = v_sender_id then raise exception 'Choose another creator to receive the gift'; end if;

  select host_id into v_host_id
  from public.live_rooms
  where id = p_room_id and status = 'live'
  for update;
  if v_host_id is null then raise exception 'LIVE room is not active'; end if;

  if not (
    exists (select 1 from public.live_participants where room_id = p_room_id and user_id = p_recipient_id)
    or exists (select 1 from public.live_guest_participants where room_id = p_room_id and user_id = p_recipient_id)
  ) then
    raise exception 'Recipient is not an active participant in this LIVE';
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

-- Return actual, room-scoped LIVE gifters. The caller must be permitted to watch the room.
create or replace function public.get_tikora_live_gift_leaderboard(
  p_room_id uuid,
  p_limit integer default 3
)
returns table(
  gifter_id uuid,
  display_name text,
  username text,
  total_coins bigint,
  total_gifts bigint
)
language plpgsql
security definer
stable
set search_path = ''
set row_security = off
as $$
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if not public.can_view_tikora_live_room(p_room_id) then
    raise exception 'You are not allowed to view this LIVE';
  end if;
  return query
    select e.sender_id,
      coalesce(p.display_name, p.username, 'Tikora creator'),
      coalesce(p.username, 'creator'),
      sum(e.coins_spent)::bigint,
      sum(e.quantity)::bigint
    from public.gift_events e
    join public.profiles p on p.id = e.sender_id
    where e.room_id = p_room_id
    group by e.sender_id, p.display_name, p.username
    order by sum(e.coins_spent) desc, sum(e.quantity) desc, min(e.created_at) asc
    limit greatest(1, least(coalesce(p_limit, 3), 10));
end;
$$;

revoke all on function public.get_tikora_live_gift_leaderboard(uuid,integer) from public, anon;
grant execute on function public.get_tikora_live_gift_leaderboard(uuid,integer) to authenticated;

-- Viewers of the room may see live gift events for the duration of the room.
drop policy if exists "gift events are visible to room participants and guests" on public.gift_events;
drop policy if exists "gift events are visible to room participants" on public.gift_events;
create policy "gift events are visible to authorized LIVE viewers"
on public.gift_events for select to authenticated
using (public.can_view_tikora_live_room(room_id));

-- Publish the gift event stream so the stage and top-gifter strip can refresh in real time.
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'gift_events'
  ) then
    alter publication supabase_realtime add table public.gift_events;
  end if;
end;
$$;

do $$
declare
  v_table text;
begin
  foreach v_table in array array['creator_gift_earnings','user_gifter_level_badges','gifter_progress','wallets'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = v_table
    ) then
      execute format('alter publication supabase_realtime add table public.%I', v_table);
    end if;
  end loop;
end;
$$;

-- Newly provisioned users receive the level-one badge through the profile trigger;
-- backfill existing profiles and their already-earned levels idempotently.
insert into public.user_gifter_level_badges(user_id, level)
select p.user_id, catalog.level
from public.gifter_progress p
join public.gifter_level_catalog catalog on catalog.xp_required <= p.xp
on conflict (user_id, level) do nothing;
