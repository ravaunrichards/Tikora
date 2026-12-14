-- Fan Club membership, private community content and the shared Heart Me identity.
-- Run after migrations 001 through 013. No billing, coin conversion or creator payouts are enabled here.

alter table public.fan_clubs
  add column if not exists updated_at timestamptz not null default now();

create table if not exists public.fan_club_settings (
  fan_club_id uuid primary key references public.fan_clubs(id) on delete cascade,
  community_link text not null default '',
  show_badges boolean not null default true,
  highlight_top_supporters boolean not null default true,
  updated_at timestamptz not null default now(),
  check (char_length(community_link) <= 2048)
);

create table if not exists public.fan_club_posts (
  id uuid primary key default gen_random_uuid(),
  fan_club_id uuid not null references public.fan_clubs(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now(),
  check (char_length(body) between 1 and 3000)
);

create table if not exists public.fan_club_messages (
  id uuid primary key default gen_random_uuid(),
  fan_club_id uuid not null references public.fan_clubs(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now(),
  check (char_length(body) between 1 and 2000)
);

create table if not exists public.fan_club_heart_me (
  fan_club_id uuid primary key references public.fan_clubs(id) on delete cascade,
  name text not null default 'Heart Me',
  symbol text not null default '💗',
  description text not null default '',
  created_by uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (char_length(name) between 1 and 50),
  check (char_length(symbol) between 1 and 16),
  check (char_length(description) <= 240)
);

create table if not exists public.fan_club_heart_me_votes (
  fan_club_id uuid not null references public.fan_club_heart_me(fan_club_id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  heart_symbol text not null,
  note text not null default '',
  created_at timestamptz not null default now(),
  primary key (fan_club_id, user_id),
  check (char_length(heart_symbol) between 1 and 16),
  check (char_length(note) <= 180)
);

create index if not exists fan_club_posts_club_created_idx
  on public.fan_club_posts(fan_club_id, created_at desc);
create index if not exists fan_club_messages_club_created_idx
  on public.fan_club_messages(fan_club_id, created_at);
create index if not exists fan_club_heart_me_votes_club_created_idx
  on public.fan_club_heart_me_votes(fan_club_id, created_at);

alter table public.fan_club_settings enable row level security;
alter table public.fan_club_posts enable row level security;
alter table public.fan_club_messages enable row level security;
alter table public.fan_club_heart_me enable row level security;
alter table public.fan_club_heart_me_votes enable row level security;

-- A security-definer predicate prevents recursive membership RLS checks
-- while allowing a member to see the roster of the club they have joined.
create or replace function public.is_tikora_fan_club_member(p_fan_club_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
set row_security = off
as $fc_member$
  select auth.uid() is not null and exists (
    select 1 from public.fan_club_memberships m
    where m.fan_club_id = p_fan_club_id and m.user_id = auth.uid()
  );
$fc_member$;

revoke all on function public.is_tikora_fan_club_member(uuid) from public, anon;
grant execute on function public.is_tikora_fan_club_member(uuid) to authenticated;

-- A paused club remains visible to current members and its owner. Pausing only
-- blocks new joins; it does not revoke existing access to the community.
drop policy if exists "fan clubs visible when enabled or to their creator" on public.fan_clubs;
drop policy if exists "fan clubs visible when enabled, owned or joined" on public.fan_clubs;
create policy "fan clubs visible when enabled, owned or joined"
on public.fan_clubs for select
using (
  enabled = true
  or creator_id = auth.uid()
  or public.is_tikora_fan_club_member(id)
);

drop policy if exists "enabled fan club perks are public" on public.fan_club_perks;
drop policy if exists "fan club perks visible to public, members and owners" on public.fan_club_perks;
create policy "fan club perks visible to public, members and owners"
on public.fan_club_perks for select
using (
  enabled = true
  or public.is_tikora_fan_club_member(fan_club_id)
  or exists (
    select 1 from public.fan_clubs c
    where c.id = fan_club_id and c.creator_id = auth.uid()
  )
);

drop policy if exists "fan memberships visible to member or club creator" on public.fan_club_memberships;
drop policy if exists "fan memberships visible to all club members and owner" on public.fan_club_memberships;
create policy "fan memberships visible to all club members and owner"
on public.fan_club_memberships for select
using (
  user_id = auth.uid()
  or public.is_tikora_fan_club_member(fan_club_id)
  or exists (
    select 1 from public.fan_clubs c
    where c.id = fan_club_id and c.creator_id = auth.uid()
  )
);

-- Replace the original self-only delete rule with a rule that also lets
-- a club owner moderate their own member list.
drop policy if exists "club owners assign fan levels" on public.fan_club_memberships;
create policy "club owners assign fan levels"
on public.fan_club_memberships for update
using (
  exists (
    select 1 from public.fan_clubs c
    where c.id = fan_club_id and c.creator_id = auth.uid()
  )
)
with check (
  exists (
    select 1 from public.fan_clubs c
    where c.id = fan_club_id and c.creator_id = auth.uid()
  )
);

-- Limit authenticated users to changing the fan_level column only.
revoke update on public.fan_club_memberships from public, anon, authenticated;
grant update (fan_level) on public.fan_club_memberships to authenticated;

drop policy if exists "users may leave their own fan club membership" on public.fan_club_memberships;
create policy "members may leave and club owners may moderate memberships"
on public.fan_club_memberships for delete
using (
  user_id = auth.uid()
  or exists (
    select 1 from public.fan_clubs c
    where c.id = fan_club_id and c.creator_id = auth.uid()
  )
);

drop policy if exists "fan club settings visible to members and owners" on public.fan_club_settings;
create policy "fan club settings visible to members and owners"
on public.fan_club_settings for select
using (
  exists (
    select 1 from public.fan_clubs c
    where c.id = fan_club_id
      and (
        c.creator_id = auth.uid()
        or exists (
          select 1 from public.fan_club_memberships m
          where m.fan_club_id = c.id and m.user_id = auth.uid()
        )
      )
  )
);
drop policy if exists "club owners manage fan club settings" on public.fan_club_settings;
create policy "club owners manage fan club settings"
on public.fan_club_settings for all
using (
  exists (
    select 1 from public.fan_clubs c
    where c.id = fan_club_id and c.creator_id = auth.uid()
  )
)
with check (
  exists (
    select 1 from public.fan_clubs c
    where c.id = fan_club_id and c.creator_id = auth.uid()
  )
);

drop policy if exists "fan club posts visible to members and owner" on public.fan_club_posts;
create policy "fan club posts visible to members and owner"
on public.fan_club_posts for select
using (
  exists (
    select 1 from public.fan_clubs c
    where c.id = fan_club_id
      and (
        c.creator_id = auth.uid()
        or exists (
          select 1 from public.fan_club_memberships m
          where m.fan_club_id = c.id and m.user_id = auth.uid()
        )
      )
  )
);
drop policy if exists "club owners publish exclusive fan posts" on public.fan_club_posts;
create policy "club owners publish exclusive fan posts"
on public.fan_club_posts for insert
with check (
  author_id = auth.uid()
  and exists (
    select 1 from public.fan_clubs c
    where c.id = fan_club_id and c.creator_id = auth.uid()
  )
);
drop policy if exists "club owners edit and remove exclusive fan posts" on public.fan_club_posts;
create policy "club owners edit and remove exclusive fan posts"
on public.fan_club_posts for update
using (
  exists (
    select 1 from public.fan_clubs c
    where c.id = fan_club_id and c.creator_id = auth.uid()
  )
)
with check (
  exists (
    select 1 from public.fan_clubs c
    where c.id = fan_club_id and c.creator_id = auth.uid()
  )
);
drop policy if exists "club owners remove exclusive fan posts" on public.fan_club_posts;
create policy "club owners remove exclusive fan posts"
on public.fan_club_posts for delete
using (
  exists (
    select 1 from public.fan_clubs c
    where c.id = fan_club_id and c.creator_id = auth.uid()
  )
);

drop policy if exists "fan club chat visible to members and owner" on public.fan_club_messages;
create policy "fan club chat visible to members and owner"
on public.fan_club_messages for select
using (
  exists (
    select 1 from public.fan_clubs c
    where c.id = fan_club_id
      and (
        c.creator_id = auth.uid()
        or exists (
          select 1 from public.fan_club_memberships m
          where m.fan_club_id = c.id and m.user_id = auth.uid()
        )
      )
  )
);
drop policy if exists "members and owners send fan club messages" on public.fan_club_messages;
create policy "members and owners send fan club messages"
on public.fan_club_messages for insert
with check (
  author_id = auth.uid()
  and exists (
    select 1 from public.fan_clubs c
    where c.id = fan_club_id
      and (
        c.creator_id = auth.uid()
        or exists (
          select 1 from public.fan_club_memberships m
          where m.fan_club_id = c.id and m.user_id = auth.uid()
        )
      )
  )
);
drop policy if exists "authors and club owners remove fan club messages" on public.fan_club_messages;
create policy "authors and club owners remove fan club messages"
on public.fan_club_messages for delete
using (
  author_id = auth.uid()
  or exists (
    select 1 from public.fan_clubs c
    where c.id = fan_club_id and c.creator_id = auth.uid()
  )
);

drop policy if exists "Heart Me visible to members and owner" on public.fan_club_heart_me;
create policy "Heart Me visible to members and owner"
on public.fan_club_heart_me for select
using (
  exists (
    select 1 from public.fan_clubs c
    where c.id = fan_club_id
      and (
        c.creator_id = auth.uid()
        or exists (
          select 1 from public.fan_club_memberships m
          where m.fan_club_id = c.id and m.user_id = auth.uid()
        )
      )
  )
);
drop policy if exists "club owners create and update Heart Me" on public.fan_club_heart_me;
create policy "club owners create and update Heart Me"
on public.fan_club_heart_me for all
using (
  exists (
    select 1 from public.fan_clubs c
    where c.id = fan_club_id and c.creator_id = auth.uid()
  )
)
with check (
  created_by = auth.uid()
  and exists (
    select 1 from public.fan_clubs c
    where c.id = fan_club_id and c.creator_id = auth.uid()
  )
);

drop policy if exists "Heart Me contributions visible to members and owner" on public.fan_club_heart_me_votes;
create policy "Heart Me contributions visible to members and owner"
on public.fan_club_heart_me_votes for select
using (
  exists (
    select 1 from public.fan_clubs c
    where c.id = fan_club_id
      and (
        c.creator_id = auth.uid()
        or exists (
          select 1 from public.fan_club_memberships m
          where m.fan_club_id = c.id and m.user_id = auth.uid()
        )
      )
  )
);
drop policy if exists "members contribute their own Heart Me" on public.fan_club_heart_me_votes;
drop policy if exists "members and creator contribute their own Heart Me" on public.fan_club_heart_me_votes;
create policy "members and creator contribute their own Heart Me"
on public.fan_club_heart_me_votes for all
using (
  user_id = auth.uid()
  and (
    public.is_tikora_fan_club_member(fan_club_id)
    or exists (
      select 1 from public.fan_clubs c
      where c.id = fan_club_id and c.creator_id = auth.uid()
    )
  )
)
with check (
  user_id = auth.uid()
  and (
    public.is_tikora_fan_club_member(fan_club_id)
    or exists (
      select 1 from public.fan_clubs c
      where c.id = fan_club_id and c.creator_id = auth.uid()
    )
  )
);

-- Public directory RPC returns aggregate counts only; member identities and private
-- community links remain protected behind the membership policies above.
create or replace function public.get_tikora_fan_club_directory()
returns table (
  id uuid,
  creator_id uuid,
  name text,
  description text,
  creator_name text,
  username text,
  avatar_url text,
  member_count bigint,
  is_member boolean,
  enabled boolean
)
language sql
stable
security definer
set search_path = public
set row_security = off
as $$
  select
    c.id,
    c.creator_id,
    c.name,
    c.description,
    p.display_name as creator_name,
    p.username,
    p.avatar_url,
    (select count(*) from public.fan_club_memberships m where m.fan_club_id = c.id) as member_count,
    exists (
      select 1 from public.fan_club_memberships mine
      where mine.fan_club_id = c.id and mine.user_id = auth.uid()
    ) as is_member,
    c.enabled
  from public.fan_clubs c
  join public.profiles p on p.id = c.creator_id
  where c.enabled = true
     or c.creator_id = auth.uid()
     or public.is_tikora_fan_club_member(c.id)
  order by c.created_at desc;
$$;

revoke all on function public.get_tikora_fan_club_directory() from public;
grant execute on function public.get_tikora_fan_club_directory() to anon, authenticated;

-- Keep Fan Club chat updates live for current members.
do $fc_realtime$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
       where pubname = 'supabase_realtime'
         and schemaname = 'public'
         and tablename = 'fan_club_messages'
     ) then
    execute 'alter publication supabase_realtime add table public.fan_club_messages';
  end if;
end;
$fc_realtime$;

-- Top supporters are calculated from gifts sent to the creator, but only for
-- current Fan Club members and only when the creator has enabled the display.
create or replace function public.get_tikora_fan_club_top_supporters(
  p_fan_club_id uuid,
  p_limit integer default 5
)
returns table (
  user_id uuid,
  display_name text,
  username text,
  total_coins bigint,
  total_gifts bigint
)
language plpgsql
stable
security definer
set search_path = ''
set row_security = off
as $fc_support$
declare
  v_creator_id uuid;
  v_highlight boolean;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  select c.creator_id into v_creator_id
  from public.fan_clubs c
  where c.id = p_fan_club_id;

  if v_creator_id is null then
    raise exception 'Fan Club not found';
  end if;

  if auth.uid() <> v_creator_id
     and not public.is_tikora_fan_club_member(p_fan_club_id) then
    raise exception 'Join this Fan Club to view its supporters';
  end if;

  select coalesce(s.highlight_top_supporters, true) into v_highlight
  from public.fan_club_settings s
  where s.fan_club_id = p_fan_club_id;

  if not coalesce(v_highlight, true) then
    return;
  end if;

  return query
    select
      e.sender_id,
      coalesce(p.display_name, p.username, 'Tikora member'),
      coalesce(p.username, 'creator'),
      sum(e.coins_spent)::bigint,
      sum(e.quantity)::bigint
    from public.gift_events e
    join public.fan_club_memberships m
      on m.user_id = e.sender_id and m.fan_club_id = p_fan_club_id
    join public.profiles p on p.id = e.sender_id
    where e.recipient_id = v_creator_id
    group by e.sender_id, p.display_name, p.username
    order by sum(e.coins_spent) desc, sum(e.quantity) desc, min(e.created_at) asc
    limit greatest(1, least(coalesce(p_limit, 5), 10));
end;
$fc_support$;

revoke all on function public.get_tikora_fan_club_top_supporters(uuid,integer) from public, anon;
grant execute on function public.get_tikora_fan_club_top_supporters(uuid,integer) to authenticated;

-- Notify a creator when someone joins, and notify members when the creator
-- publishes a members-only update. Chat messages are intentionally not push-notified.
create or replace function public.notify_tikora_fan_club_activity()
returns trigger
language plpgsql
security definer
set search_path = public
set row_security = off
as $$
declare
  v_creator uuid;
  v_club_name text;
  v_actor_name text;
  v_member record;
begin
  if tg_table_name = 'fan_club_memberships' then
    select c.creator_id, c.name into v_creator, v_club_name
    from public.fan_clubs c where c.id = new.fan_club_id;
    if v_creator is not null and v_creator <> new.user_id then
      select p.display_name into v_actor_name from public.profiles p where p.id = new.user_id;
      insert into public.user_notifications(user_id, notification_type, title, body, reference_id)
      values (
        v_creator,
        'fan_club_join',
        'New Fan Club member',
        coalesce(v_actor_name, 'A creator') || ' joined ' || coalesce(v_club_name, 'your Fan Club') || '.',
        new.fan_club_id
      );
    end if;
    if exists (select 1 from public.fan_club_heart_me h where h.fan_club_id = new.fan_club_id) then
      insert into public.user_notifications(user_id, notification_type, title, body, reference_id)
      values (
        new.user_id,
        'fan_club_heart_me',
        'Create your community Heart Me',
        'Your Fan Club has a shared Heart Me. Add your heart to help shape the community identity.',
        new.fan_club_id
      );
    end if;
  elsif tg_table_name = 'fan_club_posts' then
    select c.creator_id, c.name into v_creator, v_club_name
    from public.fan_clubs c where c.id = new.fan_club_id;
    select p.display_name into v_actor_name from public.profiles p where p.id = new.author_id;
    for v_member in
      select m.user_id from public.fan_club_memberships m
      where m.fan_club_id = new.fan_club_id and m.user_id <> new.author_id
    loop
      insert into public.user_notifications(user_id, notification_type, title, body, reference_id)
      values (
        v_member.user_id,
        'fan_club_post',
        'New Fan Club update',
        coalesce(v_actor_name, 'The creator') || ' shared an update in ' || coalesce(v_club_name, 'your Fan Club') || '.',
        new.id
      );
    end loop;
  elsif tg_table_name = 'fan_club_heart_me' then
    select c.name into v_club_name
    from public.fan_clubs c where c.id = new.fan_club_id;
    for v_member in
      select m.user_id from public.fan_club_memberships m
      where m.fan_club_id = new.fan_club_id
    loop
      insert into public.user_notifications(user_id, notification_type, title, body, reference_id)
      values (
        v_member.user_id,
        'fan_club_heart_me',
        'Create your community Heart Me',
        coalesce(new.name, 'Heart Me') || ' is ready. Add your heart to help shape ' || coalesce(v_club_name, 'your Fan Club') || '.',
        new.fan_club_id
      );
    end loop;
  end if;
  return new;
end;
$;

drop trigger if exists tikora_notify_fan_club_join on public.fan_club_memberships;
create trigger tikora_notify_fan_club_join
after insert on public.fan_club_memberships
for each row execute function public.notify_tikora_fan_club_activity();

drop trigger if exists tikora_notify_fan_club_post on public.fan_club_posts;
create trigger tikora_notify_fan_club_post
after insert on public.fan_club_posts
for each row execute function public.notify_tikora_fan_club_activity();

drop trigger if exists tikora_notify_fan_club_heart_me on public.fan_club_heart_me;
create trigger tikora_notify_fan_club_heart_me
after insert on public.fan_club_heart_me
for each row execute function public.notify_tikora_fan_club_activity();
