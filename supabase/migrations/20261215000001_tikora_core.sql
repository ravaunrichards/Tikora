-- Tikora is isolated from the pre-existing Minglora public schema.
create schema if not exists tikora;
grant usage on schema tikora to anon, authenticated, service_role;
alter default privileges for role postgres in schema tikora grant all on tables to anon, authenticated, service_role;
alter default privileges for role postgres in schema tikora grant usage, select, update on sequences to anon, authenticated, service_role;
alter default privileges for role postgres in schema tikora revoke execute on functions from public;
alter default privileges for role postgres in schema tikora grant execute on functions to anon, authenticated, service_role;
alter role authenticator set pgrst.db_schemas = 'public, graphql_public, tikora';
notify pgrst, 'reload config';

-- Tikora core schema
-- Run with Supabase migrations. Gift spending is server-side through send_gift().
create extension if not exists pgcrypto;

create table if not exists tikora.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique,
  display_name text not null default 'New creator',
  bio text not null default '',
  avatar_url text,
  creator_level smallint not null default 1 check (creator_level between 1 and 50),
  gifter_xp bigint not null default 0 check (gifter_xp >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists tikora.wallets (
  user_id uuid primary key references tikora.profiles(id) on delete cascade,
  coins bigint not null default 500 check (coins >= 0),
  updated_at timestamptz not null default now()
);

create table if not exists tikora.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references tikora.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 280),
  media_url text,
  media_type text check (media_type in ('image', 'video')),
  topic text not null default 'Community',
  visibility text not null default 'public' check (visibility in ('public', 'followers', 'private')),
  created_at timestamptz not null default now()
);

create table if not exists tikora.follows (
  follower_id uuid not null references tikora.profiles(id) on delete cascade,
  followed_id uuid not null references tikora.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, followed_id),
  check (follower_id <> followed_id)
);

create table if not exists tikora.post_likes (
  post_id uuid not null references tikora.posts(id) on delete cascade,
  user_id uuid not null references tikora.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

create table if not exists tikora.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references tikora.posts(id) on delete cascade,
  author_id uuid not null references tikora.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 500),
  created_at timestamptz not null default now()
);

create table if not exists tikora.live_rooms (
  id uuid primary key default gen_random_uuid(),
  host_id uuid not null references tikora.profiles(id) on delete cascade,
  room_name text not null unique,
  title text not null default 'Live on Tikora',
  mode text not null default 'camera' check (mode in ('camera', 'audio_only', 'mobile_gaming')),
  layout text not null default 'side_by_side',
  audience text not null default 'public' check (audience in ('public', 'followers', 'private')),
  status text not null default 'scheduled' check (status in ('scheduled', 'live', 'ended')),
  battle_enabled boolean not null default false,
  battle_score_a bigint not null default 0 check (battle_score_a >= 0),
  battle_score_b bigint not null default 0 check (battle_score_b >= 0),
  started_at timestamptz,
  ended_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists tikora.live_participants (
  room_id uuid not null references tikora.live_rooms(id) on delete cascade,
  user_id uuid not null references tikora.profiles(id) on delete cascade,
  role text not null default 'co_host' check (role in ('host', 'co_host')),
  team text not null default 'a' check (team in ('a', 'b')),
  audio_only boolean not null default false,
  joined_at timestamptz not null default now(),
  primary key (room_id, user_id)
);

create table if not exists tikora.gifts (
  id text primary key,
  name text not null,
  emoji text not null,
  coin_cost integer not null check (coin_cost > 0),
  tier text not null check (tier in ('Starter', 'Classic', 'Premium', 'Elite')),
  active boolean not null default true
);

create table if not exists tikora.gift_events (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references tikora.live_rooms(id) on delete cascade,
  sender_id uuid not null references tikora.profiles(id) on delete cascade,
  recipient_id uuid not null references tikora.profiles(id) on delete cascade,
  gift_id text not null references tikora.gifts(id),
  quantity integer not null check (quantity between 1 and 100),
  coins_spent bigint not null check (coins_spent > 0),
  created_at timestamptz not null default now()
);

create table if not exists tikora.wallet_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references tikora.profiles(id) on delete cascade,
  transaction_type text not null check (transaction_type in ('purchase', 'gift_spend', 'refund', 'admin_adjustment')),
  amount bigint not null,
  reference_id uuid,
  note text,
  created_at timestamptz not null default now()
);

create table if not exists tikora.league_scores (
  user_id uuid not null references tikora.profiles(id) on delete cascade,
  cycle_start date not null default date_trunc('week', now())::date,
  points bigint not null default 0 check (points >= 0),
  updated_at timestamptz not null default now(),
  primary key (user_id, cycle_start)
);

create table if not exists tikora.badges (
  id text primary key,
  name text not null,
  description text not null default '',
  image_url text,
  badge_type text not null default 'level'
);

create table if not exists tikora.user_badges (
  user_id uuid not null references tikora.profiles(id) on delete cascade,
  badge_id text not null references tikora.badges(id) on delete cascade,
  awarded_at timestamptz not null default now(),
  primary key (user_id, badge_id)
);

create index if not exists posts_author_created_idx on tikora.posts(author_id, created_at desc);
create index if not exists comments_post_created_idx on tikora.comments(post_id, created_at);
create index if not exists live_rooms_status_created_idx on tikora.live_rooms(status, created_at desc);
create index if not exists gift_events_room_created_idx on tikora.gift_events(room_id, created_at desc);
create index if not exists league_scores_cycle_points_idx on tikora.league_scores(cycle_start, points desc);

create or replace function tikora.handle_new_tikora_user()
returns trigger
language plpgsql
security definer
set search_path = tikora
as $$
declare
  base_username text;
  safe_username text;
begin
  -- Supabase Auth is shared with Minglora; only Tikora sign-ups create Tikora profiles.
  if coalesce(new.raw_user_meta_data->>'app', '') <> 'tikora' then
    return new;
  end if;

  base_username := lower(regexp_replace(coalesce(new.raw_user_meta_data->>'username', split_part(coalesce(new.email, 'creator'), '@', 1)), '[^a-zA-Z0-9_]', '', 'g'));
  if base_username = '' then base_username := 'creator'; end if;
  safe_username := base_username || '_' || substr(new.id::text, 1, 6);

  insert into tikora.profiles (id, username, display_name)
  values (new.id, safe_username, coalesce(new.raw_user_meta_data->>'display_name', 'New creator'))
  on conflict (id) do nothing;

  insert into tikora.wallets (user_id, coins)
  values (new.id, 500)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created_tikora on auth.users;
create trigger on_auth_user_created_tikora
  after insert on auth.users
  for each row execute procedure tikora.handle_new_tikora_user();



-- Existing shared-auth users get a Tikora profile only when they first sign in to Tikora.
create or replace function tikora.ensure_tikora_profile()
returns boolean
language plpgsql
security definer
set search_path = tikora, auth
as $$
declare
  v_user_id uuid := auth.uid();
  v_user auth.users%rowtype;
  base_username text;
  safe_username text;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  select * into v_user from auth.users where id = v_user_id;
  if not found then
    raise exception 'Authenticated account was not found';
  end if;

  base_username := lower(regexp_replace(coalesce(v_user.raw_user_meta_data->>'username', split_part(coalesce(v_user.email, 'creator'), '@', 1)), '[^a-zA-Z0-9_]', '', 'g'));
  if base_username = '' then base_username := 'creator'; end if;
  safe_username := base_username || '_' || substr(v_user.id::text, 1, 6);

  insert into tikora.profiles (id, username, display_name)
  values (v_user.id, safe_username, coalesce(v_user.raw_user_meta_data->>'display_name', 'New creator'))
  on conflict (id) do nothing;

  insert into tikora.wallets (user_id, coins)
  values (v_user.id, 500)
  on conflict (user_id) do nothing;

  return true;
end;
$$;
revoke all on function tikora.ensure_tikora_profile() from public, anon;
grant execute on function tikora.ensure_tikora_profile() to authenticated;

create or replace function tikora.add_tikora_room_host()
returns trigger
language plpgsql
security definer
set search_path = tikora
as $$
begin
  insert into tikora.live_participants (room_id, user_id, role, team)
  values (new.id, new.host_id, 'host', 'a')
  on conflict (room_id, user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_tikora_room_created on tikora.live_rooms;
create trigger on_tikora_room_created
  after insert on tikora.live_rooms
  for each row execute procedure tikora.add_tikora_room_host();

create or replace function tikora.send_gift(
  p_room_id uuid,
  p_recipient_id uuid,
  p_gift_id text,
  p_quantity integer default 1
)
returns jsonb
language plpgsql
security definer
set search_path = tikora, auth
as $$
declare
  v_sender_id uuid := auth.uid();
  v_host_id uuid;
  v_cost integer;
  v_total bigint;
  v_gift_name text;
  v_event_id uuid;
  v_remaining bigint;
  v_xp bigint;
begin
  if v_sender_id is null then
    raise exception 'Authentication required';
  end if;
  if p_quantity < 1 or p_quantity > 100 then
    raise exception 'Gift quantity must be between 1 and 100';
  end if;

  select host_id into v_host_id
  from tikora.live_rooms
  where id = p_room_id and status = 'live';

  if v_host_id is null then
    raise exception 'Live room is not active';
  end if;

  if not exists (
    select 1 from tikora.live_participants
    where room_id = p_room_id and user_id = p_recipient_id
  ) then
    raise exception 'Recipient is not a participant in this room';
  end if;

  select coin_cost, name into v_cost, v_gift_name
  from tikora.gifts
  where id = p_gift_id and active = true;

  if v_cost is null then
    raise exception 'Gift is unavailable';
  end if;

  v_total := v_cost::bigint * p_quantity::bigint;

  update tikora.wallets
  set coins = coins - v_total, updated_at = now()
  where user_id = v_sender_id and coins >= v_total
  returning coins into v_remaining;

  if v_remaining is null then
    raise exception 'Insufficient coin balance';
  end if;

  insert into tikora.gift_events (room_id, sender_id, recipient_id, gift_id, quantity, coins_spent)
  values (p_room_id, v_sender_id, p_recipient_id, p_gift_id, p_quantity, v_total)
  returning id into v_event_id;

  insert into tikora.wallet_transactions (user_id, transaction_type, amount, reference_id, note)
  values (v_sender_id, 'gift_spend', -v_total, v_event_id, 'Sent ' || p_quantity || ' x ' || v_gift_name);

  update tikora.profiles
  set gifter_xp = gifter_xp + v_total, updated_at = now()
  where id = v_sender_id
  returning gifter_xp into v_xp;

  insert into tikora.league_scores (user_id, cycle_start, points)
  values (p_recipient_id, date_trunc('week', now())::date, v_total)
  on conflict (user_id, cycle_start)
  do update set points = tikora.league_scores.points + excluded.points, updated_at = now();

  return jsonb_build_object(
    'event_id', v_event_id,
    'gift_name', v_gift_name,
    'coins_spent', v_total,
    'coins_remaining', v_remaining,
    'gifter_xp', v_xp
  );
end;
$$;

grant execute on function tikora.send_gift(uuid, uuid, text, integer) to authenticated;

insert into tikora.gifts (id, name, emoji, coin_cost, tier) values
  ('thumbs-up', 'Thumbs Up', '👍', 5, 'Starter'),
  ('fire', 'This is Fire', '🔥', 10, 'Starter'),
  ('rose', 'Rose', '🌹', 15, 'Starter'),
  ('love', 'Love', '💗', 25, 'Starter'),
  ('happy-day', 'Happy Day', '🌈', 50, 'Classic'),
  ('fancy-pearl', 'Fancy Pearl', '🦪', 100, 'Classic'),
  ('first-place', '1st Place', '🏅', 250, 'Classic'),
  ('lets-ride', 'Let''s Ride', '🏎️', 500, 'Premium'),
  ('gold-gummy', 'Gold Gummy', '🧸', 1000, 'Premium'),
  ('elite-status', 'Elite Status', '✈️', 1500, 'Elite'),
  ('ice-diamond', 'Ice Diamond', '💎', 2000, 'Elite'),
  ('pure-royalty', 'Pure Royalty', '👑', 3000, 'Elite')
on conflict (id) do update
set name = excluded.name,
    emoji = excluded.emoji,
    coin_cost = excluded.coin_cost,
    tier = excluded.tier;

alter table tikora.profiles enable row level security;
alter table tikora.wallets enable row level security;
alter table tikora.posts enable row level security;
alter table tikora.follows enable row level security;
alter table tikora.post_likes enable row level security;
alter table tikora.comments enable row level security;
alter table tikora.live_rooms enable row level security;
alter table tikora.live_participants enable row level security;
alter table tikora.gifts enable row level security;
alter table tikora.gift_events enable row level security;
alter table tikora.wallet_transactions enable row level security;
alter table tikora.league_scores enable row level security;
alter table tikora.badges enable row level security;
alter table tikora.user_badges enable row level security;

create policy "profiles are visible to the community" on tikora.profiles for select using (true);
create policy "users can create their own profile" on tikora.profiles for insert with check (auth.uid() = id);
create policy "users can edit their own profile" on tikora.profiles for update using (auth.uid() = id) with check (auth.uid() = id);
create policy "wallet is visible to its owner" on tikora.wallets for select using (auth.uid() = user_id);

create policy "public posts are visible" on tikora.posts for select using (
  visibility = 'public'
  or author_id = auth.uid()
  or (visibility = 'followers' and exists (
    select 1 from tikora.follows f where f.follower_id = auth.uid() and f.followed_id = author_id
  ))
);
create policy "users can publish their own posts" on tikora.posts for insert with check (auth.uid() = author_id);
create policy "authors can edit their own posts" on tikora.posts for update using (auth.uid() = author_id) with check (auth.uid() = author_id);
create policy "authors can delete their own posts" on tikora.posts for delete using (auth.uid() = author_id);

create policy "follows are visible" on tikora.follows for select using (true);
create policy "users can follow from their own account" on tikora.follows for insert with check (auth.uid() = follower_id);
create policy "users can unfollow from their own account" on tikora.follows for delete using (auth.uid() = follower_id);

create policy "likes are visible" on tikora.post_likes for select using (true);
create policy "users can like as themselves" on tikora.post_likes for insert with check (auth.uid() = user_id);
create policy "users can remove their own likes" on tikora.post_likes for delete using (auth.uid() = user_id);

create policy "comments are visible" on tikora.comments for select using (true);
create policy "users can comment as themselves" on tikora.comments for insert with check (auth.uid() = author_id);
create policy "authors can remove their own comments" on tikora.comments for delete using (auth.uid() = author_id);

create policy "active public rooms are visible" on tikora.live_rooms for select using (audience = 'public' or host_id = auth.uid());
create policy "users can create their own live rooms" on tikora.live_rooms for insert with check (auth.uid() = host_id);
create policy "hosts can update their live rooms" on tikora.live_rooms for update using (auth.uid() = host_id) with check (auth.uid() = host_id);
create policy "hosts can end their live rooms" on tikora.live_rooms for delete using (auth.uid() = host_id);

create policy "live participants are visible" on tikora.live_participants for select using (true);
create policy "users may join themselves or hosts may add co-hosts" on tikora.live_participants for insert with check (
  auth.uid() = user_id
  or exists (select 1 from tikora.live_rooms r where r.id = room_id and r.host_id = auth.uid())
);
create policy "participants or hosts may update participation" on tikora.live_participants for update using (
  auth.uid() = user_id
  or exists (select 1 from tikora.live_rooms r where r.id = room_id and r.host_id = auth.uid())
);
create policy "participants or hosts may leave/remove participation" on tikora.live_participants for delete using (
  auth.uid() = user_id
  or exists (select 1 from tikora.live_rooms r where r.id = room_id and r.host_id = auth.uid())
);

create policy "active gifts are visible" on tikora.gifts for select using (active = true);
create policy "gift events are visible to room participants" on tikora.gift_events for select using (
  exists (select 1 from tikora.live_participants p where p.room_id = room_id and p.user_id = auth.uid())
);
create policy "users can see their own wallet transactions" on tikora.wallet_transactions for select using (auth.uid() = user_id);
create policy "league scores are public" on tikora.league_scores for select using (true);
create policy "badges are public" on tikora.badges for select using (true);
create policy "earned badges are public" on tikora.user_badges for select using (true);

revoke insert, update, delete on tikora.wallets from anon, authenticated;
revoke insert, update, delete on tikora.wallet_transactions from anon, authenticated;
revoke insert, update, delete on tikora.gift_events from anon, authenticated;
revoke insert, update, delete on tikora.league_scores from anon, authenticated;
