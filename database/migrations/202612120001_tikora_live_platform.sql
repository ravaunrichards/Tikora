-- TIKORA LIVE foundation. Apply only to the dedicated TIKORA Supabase project.
-- All privileged writes (session lifecycle, role reservations, gifts, battle scoring)
-- must go through authenticated server/Edge Functions using a server-only key.

create table if not exists public.live_sessions (
  id uuid primary key default gen_random_uuid(),
  host_user_id uuid not null references auth.users(id) on delete cascade,
  room_name text not null unique,
  title text not null check (char_length(title) between 1 and 120),
  description text not null default '',
  cover_url text,
  status text not null default 'scheduled' check (status in ('scheduled','live','ended')),
  visibility text not null default 'public' check (visibility in ('public','followers','subscribers','private')),
  allow_cohost boolean not null default true,
  allow_multi_guest boolean not null default true,
  max_cohosts smallint not null default 3 check (max_cohosts between 0 and 3),
  max_guests smallint not null default 8 check (max_guests between 0 and 8),
  viewer_count integer not null default 0 check (viewer_count >= 0),
  like_count bigint not null default 0 check (like_count >= 0),
  started_at timestamptz,
  ended_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists live_sessions_discovery_idx
  on public.live_sessions (status, visibility, started_at desc)
  where status = 'live';

create index if not exists live_sessions_host_idx
  on public.live_sessions (host_user_id, created_at desc);

create table if not exists public.live_participants (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.live_sessions(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('host','cohost','guest','moderator','viewer')),
  status text not null default 'invited' check (status in ('invited','active','left','removed')),
  invited_by uuid references auth.users(id) on delete set null,
  joined_at timestamptz,
  left_at timestamptz,
  created_at timestamptz not null default now(),
  unique (session_id, user_id)
);

create index if not exists live_participants_session_role_idx
  on public.live_participants (session_id, role, status);

create table if not exists public.live_chat_messages (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.live_sessions(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 500),
  message_type text not null default 'text' check (message_type in ('text','system','question')),
  is_pinned boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists live_chat_session_created_idx
  on public.live_chat_messages (session_id, created_at desc);

create table if not exists public.live_gifts (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.live_sessions(id) on delete cascade,
  sender_user_id uuid not null references auth.users(id),
  recipient_user_id uuid not null references auth.users(id),
  gift_code text not null,
  quantity integer not null default 1 check (quantity between 1 and 1000),
  coin_value bigint not null check (coin_value > 0),
  payment_reference text unique,
  status text not null default 'pending' check (status in ('pending','confirmed','refunded','failed')),
  created_at timestamptz not null default now()
);

create index if not exists live_gifts_session_created_idx
  on public.live_gifts (session_id, created_at desc);

create table if not exists public.live_battles (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.live_sessions(id) on delete cascade,
  battle_type text not null check (battle_type in ('one_on_one','team')),
  status text not null default 'pending' check (status in ('pending','active','completed','cancelled')),
  team_a_user_ids uuid[] not null default '{}',
  team_b_user_ids uuid[] not null default '{}',
  team_a_score bigint not null default 0 check (team_a_score >= 0),
  team_b_score bigint not null default 0 check (team_b_score >= 0),
  duration_seconds integer not null default 180 check (duration_seconds between 30 and 900),
  starts_at timestamptz,
  ends_at timestamptz,
  winner text check (winner in ('team_a','team_b','draw')),
  created_at timestamptz not null default now()
);

create table if not exists public.live_reports (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.live_sessions(id) on delete cascade,
  reporter_user_id uuid not null references auth.users(id),
  reported_user_id uuid references auth.users(id),
  category text not null,
  details text not null default '',
  status text not null default 'open' check (status in ('open','reviewing','actioned','dismissed')),
  created_at timestamptz not null default now()
);

alter table public.live_sessions enable row level security;
alter table public.live_participants enable row level security;
alter table public.live_chat_messages enable row level security;
alter table public.live_gifts enable row level security;
alter table public.live_battles enable row level security;
alter table public.live_reports enable row level security;

-- Public live discovery is read-only to clients. Private/follower/subscriber
-- visibility checks are intentionally delegated to the trusted application API.
drop policy if exists "Public live sessions are discoverable" on public.live_sessions;
create policy "Public live sessions are discoverable"
  on public.live_sessions for select to anon, authenticated
  using (status = 'live' and visibility = 'public');

drop policy if exists "Hosts can read their own sessions" on public.live_sessions;
create policy "Hosts can read their own sessions"
  on public.live_sessions for select to authenticated
  using (host_user_id = (select auth.uid()));

drop policy if exists "Participants can read their session membership" on public.live_participants;
create policy "Participants can read their session membership"
  on public.live_participants for select to authenticated
  using (
    user_id = (select auth.uid())
    or exists (
      select 1 from public.live_sessions s
      where s.id = session_id and s.host_user_id = (select auth.uid())
    )
  );

drop policy if exists "Live chat is readable for public sessions" on public.live_chat_messages;
create policy "Live chat is readable for public sessions"
  on public.live_chat_messages for select to anon, authenticated
  using (
    exists (
      select 1 from public.live_sessions s
      where s.id = session_id and s.status = 'live' and s.visibility = 'public'
    )
  );

drop policy if exists "Users can send chat to public live sessions" on public.live_chat_messages;
create policy "Users can send chat to public live sessions"
  on public.live_chat_messages for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.live_sessions s
      where s.id = session_id and s.status = 'live' and s.visibility = 'public'
    )
  );

drop policy if exists "Public gift totals are readable" on public.live_gifts;
create policy "Public gift totals are readable"
  on public.live_gifts for select to anon, authenticated
  using (status = 'confirmed' and exists (
    select 1 from public.live_sessions s
    where s.id = session_id and s.status = 'live' and s.visibility = 'public'
  ));

drop policy if exists "Public battle state is readable" on public.live_battles;
create policy "Public battle state is readable"
  on public.live_battles for select to anon, authenticated
  using (exists (
    select 1 from public.live_sessions s
    where s.id = session_id and s.status = 'live' and s.visibility = 'public'
  ));

drop policy if exists "Users can create their own live reports" on public.live_reports;
create policy "Users can create their own live reports"
  on public.live_reports for insert to authenticated
  with check (reporter_user_id = (select auth.uid()));

-- No client-side insert/update/delete policies are granted for sessions,
-- participant roles, gifts, battles, or reports. Trusted server code must
-- validate identity, role capacity, moderation state, purchase status and webhooks.
