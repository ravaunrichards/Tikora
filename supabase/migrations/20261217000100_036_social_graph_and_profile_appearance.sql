-- Tikora social connections and profile appearance.
-- Adds first-class mutual friends, block enforcement, private profile-cover uploads,
-- saved profile theme/wallpaper settings, and accurate public creator-like counts.

begin;

alter table public.profiles
  add column if not exists cover_path text,
  add column if not exists cover_url text,
  add column if not exists profile_theme text not null default 'ocean',
  add column if not exists profile_wallpaper text not null default 'aurora';

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'profiles_profile_theme_check'
      and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles
      add constraint profiles_profile_theme_check
      check (profile_theme in ('ocean', 'sunset', 'midnight', 'forest'));
  end if;
  if not exists (
    select 1 from pg_constraint
    where conname = 'profiles_profile_wallpaper_check'
      and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles
      add constraint profiles_profile_wallpaper_check
      check (profile_wallpaper in ('aurora', 'coast', 'gradient', 'minimal'));
  end if;
end
$$;

create table if not exists public.blocks (
  blocker_id uuid not null references public.profiles(id) on delete cascade,
  blocked_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  constraint tikora_blocks_not_self check (blocker_id <> blocked_id)
);

create index if not exists tikora_blocks_blocked_by_idx
  on public.blocks (blocked_id, blocker_id);

alter table public.blocks enable row level security;
revoke all on table public.blocks from public, anon, authenticated;
grant select on table public.blocks to authenticated;
drop policy if exists tikora_blocks_read_own on public.blocks;
create policy tikora_blocks_read_own
  on public.blocks for select to authenticated
  using (blocker_id = (select auth.uid()));

-- This helper reveals only whether the current authenticated account has a block
-- relationship with one requested peer. It never exposes another user's block list.
create or replace function public.is_tikora_user_blocked(p_peer_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
set row_security = off
as $$
  select case
    when p_peer_id is null then true
    when auth.uid() is null then not public.is_tikora_account_active(p_peer_id)
    else not public.is_tikora_account_active(auth.uid())
      or not public.is_tikora_account_active(p_peer_id)
      or exists (
        select 1
        from public.blocks b
        where (b.blocker_id = auth.uid() and b.blocked_id = p_peer_id)
           or (b.blocker_id = p_peer_id and b.blocked_id = auth.uid())
      )
  end;
$$;
revoke all on function public.is_tikora_user_blocked(uuid) from public;
grant execute on function public.is_tikora_user_blocked(uuid) to anon, authenticated;

create or replace function public.block_tikora_user(p_blocked_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_blocker_id uuid := auth.uid();
begin
  if v_blocker_id is null then
    raise exception 'Sign in to block a Tikora account';
  end if;
  if p_blocked_id is null or p_blocked_id = v_blocker_id then
    raise exception 'Choose another Tikora account to block';
  end if;
  if public.is_tikora_user_blocked(p_blocked_id) then
    raise exception 'This Tikora account is not available';
  end if;

  insert into public.blocks (blocker_id, blocked_id)
  values (v_blocker_id, p_blocked_id)
  on conflict (blocker_id, blocked_id) do nothing;

  -- A block removes both directions of the follow relationship immediately.
  delete from public.follows
  where (follower_id = v_blocker_id and followed_id = p_blocked_id)
     or (follower_id = p_blocked_id and followed_id = v_blocker_id);

  -- Active one-to-one calls between these accounts are ended atomically.
  update public.tikora_calls
  set status = 'ended', ended_at = now()
  where status in ('ringing', 'accepted')
    and (
      (caller_id = v_blocker_id and callee_id = p_blocked_id)
      or (caller_id = p_blocked_id and callee_id = v_blocker_id)
    );

  return true;
end;
$$;
revoke all on function public.block_tikora_user(uuid) from public, anon;
grant execute on function public.block_tikora_user(uuid) to authenticated;

create or replace function public.unblock_tikora_user(p_blocked_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_blocker_id uuid := auth.uid();
begin
  if v_blocker_id is null then
    raise exception 'Sign in to unblock a Tikora account';
  end if;
  if p_blocked_id is null or p_blocked_id = v_blocker_id then
    raise exception 'Choose a valid Tikora account to unblock';
  end if;

  delete from public.blocks
  where blocker_id = v_blocker_id and blocked_id = p_blocked_id;

  return true;
end;
$$;
revoke all on function public.unblock_tikora_user(uuid) from public, anon;
grant execute on function public.unblock_tikora_user(uuid) to authenticated;

-- Counts are computed from real likes on public posts. SECURITY INVOKER keeps
-- the result subject to the caller's current Tikora RLS visibility rules.
create or replace function public.get_tikora_public_creator_like_counts(p_profile_ids uuid[])
returns table (profile_id uuid, likes_count bigint)
language sql
stable
security invoker
set search_path = ''
as $$
  select p.author_id, count(l.post_id)::bigint
  from public.posts p
  join public.post_likes l on l.post_id = p.id
  where p.author_id = any(coalesce(p_profile_ids, array[]::uuid[]))
    and p.visibility = 'public'
  group by p.author_id;
$$;
revoke all on function public.get_tikora_public_creator_like_counts(uuid[]) from public, anon;
grant execute on function public.get_tikora_public_creator_like_counts(uuid[]) to authenticated;

-- Keep the blocker able to see their own blocked list so they can unblock later.
-- A peer who blocked the current account remains hidden from that account.
drop policy if exists "profiles are visible to the community" on public.profiles;
create policy "profiles are visible to the community"
  on public.profiles for select to anon, authenticated
  using (
    id = (select auth.uid())
    or not public.is_tikora_user_blocked(id)
    or exists (
      select 1 from public.blocks b
      where b.blocker_id = (select auth.uid())
        and b.blocked_id = profiles.id
    )
  );

drop policy if exists "users can follow from their own account" on public.follows;
create policy "users can follow from their own account"
  on public.follows for insert to authenticated
  with check (
    follower_id = (select auth.uid())
    and follower_id <> followed_id
    and not public.is_tikora_user_blocked(followed_id)
  );

-- Blocked accounts cannot appear in each other's public/follower-only feed reads.
drop policy if exists "public posts are visible" on public.posts;
create policy "public posts are visible"
  on public.posts for select to anon, authenticated
  using (
    not public.is_tikora_user_blocked(author_id)
    and (
      author_id = (select auth.uid())
      or visibility = 'public'
      or (
        visibility = 'followers'
        and exists (
          select 1 from public.follows f
          where f.follower_id = (select auth.uid())
            and f.followed_id = posts.author_id
        )
      )
    )
  );

drop policy if exists "messages visible to sender or recipient" on public.dm_messages;
create policy "messages visible to sender or recipient"
  on public.dm_messages for select to authenticated
  using (
    (sender_id = (select auth.uid()) or recipient_id = (select auth.uid()))
    and not public.is_tikora_user_blocked(
      case when sender_id = (select auth.uid()) then recipient_id else sender_id end
    )
  );

drop policy if exists "users send direct messages as themselves" on public.dm_messages;
create policy "users send direct messages as themselves"
  on public.dm_messages for insert to authenticated
  with check (
    sender_id = (select auth.uid())
    and recipient_id <> (select auth.uid())
    and not public.is_tikora_user_blocked(recipient_id)
    and exists (select 1 from public.profiles p where p.id = recipient_id)
  );

drop policy if exists "recipients mark messages as read" on public.dm_messages;
create policy "recipients mark messages as read"
  on public.dm_messages for update to authenticated
  using (
    recipient_id = (select auth.uid())
    and not public.is_tikora_user_blocked(sender_id)
  )
  with check (
    recipient_id = (select auth.uid())
    and not public.is_tikora_user_blocked(sender_id)
  );

-- Direct table inserts cannot bypass the block check in the call RPC.
drop policy if exists "users can start calls as themselves" on public.tikora_calls;
create policy "users can start calls as themselves"
  on public.tikora_calls for insert to authenticated
  with check (
    caller_id = (select auth.uid())
    and caller_id <> callee_id
    and status in ('ringing', 'missed')
    and not public.is_tikora_user_blocked(callee_id)
    and exists (select 1 from public.profiles p where p.id = callee_id)
  );

create or replace function public.start_tikora_call(
  p_callee_id uuid,
  p_call_type text default 'audio'
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_caller_id uuid := auth.uid();
  v_call_id uuid;
begin
  if v_caller_id is null then raise exception 'Sign in to place a call'; end if;
  if p_callee_id is null or p_callee_id = v_caller_id then
    raise exception 'Choose another Tikora account to call';
  end if;
  if p_call_type not in ('audio', 'video') then
    raise exception 'Choose an audio or video call';
  end if;
  if not exists (select 1 from public.profiles where id = p_callee_id) then
    raise exception 'This Tikora account could not be found';
  end if;
  if public.is_tikora_user_blocked(p_callee_id) then
    raise exception 'A call cannot be placed because one of these accounts has blocked the other';
  end if;
  if exists (
    select 1 from public.tikora_calls
    where status in ('ringing', 'accepted')
      and (caller_id = v_caller_id or callee_id = v_caller_id)
  ) then
    raise exception 'Finish your current call before starting another';
  end if;

  insert into public.tikora_calls (caller_id, callee_id, call_type, status)
  values (v_caller_id, p_callee_id, p_call_type, 'ringing')
  returning id into v_call_id;
  return v_call_id;
end;
$$;

revoke all on function public.start_tikora_call(uuid, text) from public, anon;
grant execute on function public.start_tikora_call(uuid, text) to authenticated;

-- Profile covers stay in Tikora's existing private media bucket. Community
-- reads are allowed only for a path explicitly attached to an accessible profile.
drop policy if exists "profile avatars are readable by the authenticated community" on storage.objects;
create policy "profile media are readable by the authenticated community"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'tikora-media'
    and (storage.foldername(name))[1] = 'profiles'
    and exists (
      select 1
      from public.profiles p
      where p.avatar_path = storage.objects.name
         or p.cover_path = storage.objects.name
    )
  );

commit;
