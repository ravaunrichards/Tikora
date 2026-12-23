-- TIKORA Phase 6: explicit friendship, private follow requests, follower tools and relationship privacy.
-- Additive migration. It does not rewrite existing follows or reinterpret mutual follows as accepted friends.

begin;

create table if not exists public.tikora_relationship_preferences (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  allow_friend_requests boolean not null default true,
  allow_follow_requests boolean not null default true,
  show_friends boolean not null default true,
  show_followers boolean not null default true,
  show_following boolean not null default true,
  show_mutual_connections boolean not null default true,
  allow_profile_suggestions boolean not null default true,
  updated_at timestamptz not null default now()
);

alter table public.tikora_relationship_preferences enable row level security;
revoke all on table public.tikora_relationship_preferences from public, anon, authenticated;
grant select, insert, update on table public.tikora_relationship_preferences to authenticated;
create policy tikora_relationship_preferences_read_own on public.tikora_relationship_preferences
  for select to authenticated using (user_id = (select auth.uid()));
create policy tikora_relationship_preferences_insert_own on public.tikora_relationship_preferences
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy tikora_relationship_preferences_update_own on public.tikora_relationship_preferences
  for update to authenticated using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create table if not exists public.tikora_friend_requests (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.profiles(id) on delete cascade,
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','accepted','rejected','cancelled')),
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  constraint tikora_friend_requests_not_self check (sender_id <> recipient_id)
);
create unique index if not exists tikora_friend_requests_one_pending_direction
  on public.tikora_friend_requests(sender_id, recipient_id) where status = 'pending';
create unique index if not exists tikora_friend_requests_one_accepted_pair
  on public.tikora_friend_requests(least(sender_id, recipient_id), greatest(sender_id, recipient_id)) where status = 'accepted';
create index if not exists tikora_friend_requests_recipient_pending
  on public.tikora_friend_requests(recipient_id, created_at desc) where status = 'pending';
create index if not exists tikora_friend_requests_sender_history
  on public.tikora_friend_requests(sender_id, created_at desc);

alter table public.tikora_friend_requests enable row level security;
revoke all on table public.tikora_friend_requests from public, anon, authenticated;
grant select on public.tikora_friend_requests to authenticated;
create policy tikora_friend_requests_participant_read on public.tikora_friend_requests
  for select to authenticated using ((select auth.uid()) in (sender_id, recipient_id));

create table if not exists public.tikora_follow_requests (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references public.profiles(id) on delete cascade,
  target_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','accepted','rejected','cancelled')),
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  constraint tikora_follow_requests_not_self check (requester_id <> target_id)
);
create unique index if not exists tikora_follow_requests_one_pending
  on public.tikora_follow_requests(requester_id, target_id) where status = 'pending';
create index if not exists tikora_follow_requests_target_pending
  on public.tikora_follow_requests(target_id, created_at desc) where status = 'pending';

alter table public.tikora_follow_requests enable row level security;
revoke all on table public.tikora_follow_requests from public, anon, authenticated;
grant select on public.tikora_follow_requests to authenticated;
create policy tikora_follow_requests_participant_read on public.tikora_follow_requests
  for select to authenticated using ((select auth.uid()) in (requester_id, target_id));

create table if not exists public.tikora_follow_lists (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 40),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint tikora_follow_lists_name_not_blank check (trim(name) <> '')
);
create unique index if not exists tikora_follow_lists_owner_name
  on public.tikora_follow_lists(owner_id, lower(name));
create index if not exists tikora_follow_lists_owner_updated
  on public.tikora_follow_lists(owner_id, updated_at desc);
alter table public.tikora_follow_lists enable row level security;
revoke all on public.tikora_follow_lists from public, anon, authenticated;
grant select, insert, update, delete on public.tikora_follow_lists to authenticated;
create policy tikora_follow_lists_owner_all on public.tikora_follow_lists
  for all to authenticated using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

create table if not exists public.tikora_follow_list_members (
  list_id uuid not null references public.tikora_follow_lists(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  added_at timestamptz not null default now(),
  primary key (list_id, user_id)
);
alter table public.tikora_follow_list_members enable row level security;
revoke all on public.tikora_follow_list_members from public, anon, authenticated;
grant select, insert, delete on public.tikora_follow_list_members to authenticated;
create policy tikora_follow_list_members_owner_all on public.tikora_follow_list_members
  for all to authenticated
  using (exists (select 1 from public.tikora_follow_lists l where l.id = list_id and l.owner_id = (select auth.uid())))
  with check (exists (select 1 from public.tikora_follow_lists l where l.id = list_id and l.owner_id = (select auth.uid())));

create or replace function public.send_tikora_friend_request(p_recipient_id uuid)
returns uuid
language plpgsql security definer set search_path = '' set row_security = off
as $$
declare v_sender uuid := auth.uid(); v_id uuid;
begin
  if v_sender is null then raise exception 'Sign in to send a friend request'; end if;
  if p_recipient_id is null or p_recipient_id = v_sender then raise exception 'Choose another Tikora account'; end if;
  if not exists (select 1 from public.profiles p where p.id = p_recipient_id)
     or public.is_tikora_user_blocked(p_recipient_id) then raise exception 'This Tikora account is unavailable'; end if;
  if not coalesce((select allow_friend_requests from public.tikora_relationship_preferences where user_id = p_recipient_id), true)
    then raise exception 'This account is not accepting friend requests'; end if;
  if exists (select 1 from public.tikora_friend_requests r where r.status = 'accepted' and ((r.sender_id = v_sender and r.recipient_id = p_recipient_id) or (r.sender_id = p_recipient_id and r.recipient_id = v_sender))) then raise exception 'You are already friends'; end if;
  if exists (select 1 from public.tikora_friend_requests r where r.sender_id = v_sender and r.recipient_id = p_recipient_id and r.status = 'pending')
    then raise exception 'A friend request is already pending'; end if;
  if exists (select 1 from public.tikora_friend_requests r where r.sender_id = p_recipient_id and r.recipient_id = v_sender and r.status = 'pending')
    then raise exception 'This person has already sent you a request. Accept or reject their request.'; end if;
  insert into public.tikora_friend_requests(sender_id, recipient_id)
    values (v_sender, p_recipient_id) returning id into v_id;
  insert into public.user_notifications(user_id, notification_type, title, body, reference_id)
    values (p_recipient_id, 'friend_request', 'New friend request', 'Someone sent you a friend request.', v_id);
  return v_id;
end;
$$;
revoke all on function public.send_tikora_friend_request(uuid) from public, anon;
grant execute on function public.send_tikora_friend_request(uuid) to authenticated;

create or replace function public.respond_tikora_friend_request(p_request_id uuid, p_accept boolean)
returns text
language plpgsql security definer set search_path = '' set row_security = off
as $$
declare v_request public.tikora_friend_requests%rowtype; v_status text;
begin
  if auth.uid() is null then raise exception 'Sign in to manage friend requests'; end if;
  select * into v_request from public.tikora_friend_requests
    where id = p_request_id and recipient_id = auth.uid() and status = 'pending' for update;
  if not found then raise exception 'This friend request is no longer available'; end if;
  if public.is_tikora_user_blocked(v_request.sender_id) then raise exception 'This account is unavailable'; end if;
  v_status := case when p_accept then 'accepted' else 'rejected' end;
  update public.tikora_friend_requests set status = v_status, responded_at = now() where id = p_request_id;
  if p_accept then
    insert into public.user_notifications(user_id, notification_type, title, body, reference_id)
      values (v_request.sender_id, 'friend_request_accepted', 'Friend request accepted', 'Your friend request was accepted.', p_request_id);
  end if;
  return v_status;
end;
$$;
revoke all on function public.respond_tikora_friend_request(uuid, boolean) from public, anon;
grant execute on function public.respond_tikora_friend_request(uuid, boolean) to authenticated;

create or replace function public.cancel_tikora_friend_request(p_request_id uuid)
returns boolean
language plpgsql security definer set search_path = '' set row_security = off
as $$
begin
  if auth.uid() is null then raise exception 'Sign in to cancel a friend request'; end if;
  update public.tikora_friend_requests set status = 'cancelled', responded_at = now()
    where id = p_request_id and sender_id = auth.uid() and status = 'pending';
  return found;
end;
$$;
revoke all on function public.cancel_tikora_friend_request(uuid) from public, anon;
grant execute on function public.cancel_tikora_friend_request(uuid) to authenticated;

create or replace function public.request_tikora_follow(p_target_id uuid)
returns text
language plpgsql security definer set search_path = '' set row_security = off
as $$
declare v_request_id uuid; v_private boolean;
begin
  if auth.uid() is null then raise exception 'Sign in to follow Tikora creators'; end if;
  if p_target_id is null or p_target_id = auth.uid() then raise exception 'Choose another Tikora account'; end if;
  if not exists (select 1 from public.profiles p where p.id = p_target_id)
    or public.is_tikora_user_blocked(p_target_id) then raise exception 'This Tikora account is unavailable'; end if;
  if exists (select 1 from public.follows f where f.follower_id = auth.uid() and f.followed_id = p_target_id)
    then return 'following'; end if;
  select coalesce(ap.profile_private, false) into v_private
    from public.profiles p left join public.account_preferences ap on ap.user_id = p.id
    where p.id = p_target_id;
  if v_private then
    if not coalesce((select allow_follow_requests from public.tikora_relationship_preferences where user_id = p_target_id), true)
      then raise exception 'This account is not accepting follow requests'; end if;
    insert into public.tikora_follow_requests(requester_id, target_id)
      values (auth.uid(), p_target_id) on conflict (requester_id, target_id) where status = 'pending' do nothing
      returning id into v_request_id;
    if v_request_id is not null then
      insert into public.user_notifications(user_id, notification_type, title, body, reference_id)
        values (p_target_id, 'follow_request', 'New follow request', 'Someone requested to follow your private account.', v_request_id);
    end if;
    return 'requested';
  end if;
  insert into public.follows(follower_id, followed_id) values (auth.uid(), p_target_id)
    on conflict (follower_id, followed_id) do nothing;
  return 'following';
end;
$$;
revoke all on function public.request_tikora_follow(uuid) from public, anon;
grant execute on function public.request_tikora_follow(uuid) to authenticated;

create or replace function public.respond_tikora_follow_request(p_request_id uuid, p_accept boolean)
returns text
language plpgsql security definer set search_path = '' set row_security = off
as $$
declare v_request public.tikora_follow_requests%rowtype;
begin
  if auth.uid() is null then raise exception 'Sign in to manage follow requests'; end if;
  select * into v_request from public.tikora_follow_requests
    where id = p_request_id and target_id = auth.uid() and status = 'pending' for update;
  if not found then raise exception 'This follow request is no longer available'; end if;
  if public.is_tikora_user_blocked(v_request.requester_id) then raise exception 'This account is unavailable'; end if;
  update public.tikora_follow_requests set status = case when p_accept then 'accepted' else 'rejected' end,
    responded_at = now() where id = p_request_id;
  if p_accept then
    insert into public.follows(follower_id, followed_id) values (v_request.requester_id, auth.uid())
      on conflict (follower_id, followed_id) do nothing;
    insert into public.user_notifications(user_id, notification_type, title, body, reference_id)
      values (v_request.requester_id, 'follow_request_accepted', 'Follow request accepted', 'Your follow request was accepted.', p_request_id);
  end if;
  return case when p_accept then 'accepted' else 'rejected' end;
end;
$$;
revoke all on function public.respond_tikora_follow_request(uuid, boolean) from public, anon;
grant execute on function public.respond_tikora_follow_request(uuid, boolean) to authenticated;

create or replace function public.cancel_tikora_follow_request(p_request_id uuid)
returns boolean
language plpgsql security definer set search_path = '' set row_security = off
as $$
begin
  if auth.uid() is null then raise exception 'Sign in to cancel a follow request'; end if;
  update public.tikora_follow_requests set status = 'cancelled', responded_at = now()
    where id = p_request_id and requester_id = auth.uid() and status = 'pending';
  return found;
end;
$$;
revoke all on function public.cancel_tikora_follow_request(uuid) from public, anon;
grant execute on function public.cancel_tikora_follow_request(uuid) to authenticated;

create or replace function public.remove_tikora_follower(p_follower_id uuid)
returns boolean
language plpgsql security definer set search_path = '' set row_security = off
as $$
begin
  if auth.uid() is null then raise exception 'Sign in to manage followers'; end if;
  if p_follower_id is null or p_follower_id = auth.uid() then raise exception 'Choose a valid follower'; end if;
  delete from public.follows where follower_id = p_follower_id and followed_id = auth.uid();
  return found;
end;
$$;
revoke all on function public.remove_tikora_follower(uuid) from public, anon;
grant execute on function public.remove_tikora_follower(uuid) to authenticated;

create or replace function public.get_tikora_follower_growth(p_days integer default 30)
returns table (day date, new_followers bigint, cumulative_followers bigint)
language sql stable security definer set search_path = '' set row_security = off
as $$
  with bounds as (
    select greatest(7, least(coalesce(p_days, 30), 90)) as days
  ), daily as (
    select f.created_at::date as day, count(*)::bigint as total
    from public.follows f cross join bounds b
    where f.followed_id = auth.uid()
      and f.created_at >= current_date - (b.days - 1)
    group by f.created_at::date
  ), series as (
    select generate_series(current_date - ((select days from bounds) - 1), current_date, interval '1 day')::date as day
  )
  select s.day, coalesce(d.total, 0)::bigint,
    (select count(*) from public.follows f where f.followed_id = auth.uid() and f.created_at < (s.day + 1)::timestamptz)::bigint
  from series s left join daily d on d.day = s.day order by s.day;
$$;
revoke all on function public.get_tikora_follower_growth(integer) from public, anon;
grant execute on function public.get_tikora_follower_growth(integer) to authenticated;

create or replace function public.get_tikora_friend_suggestions(p_limit integer default 20)
returns table (profile_id uuid, username text, display_name text, avatar_url text, mutual_friends bigint)
language sql stable security definer set search_path = '' set row_security = off
as $$
  with my_friends as (
    select case when r.sender_id = auth.uid() then r.recipient_id else r.sender_id end as friend_id
    from public.tikora_friend_requests r
    where r.status = 'accepted' and auth.uid() in (r.sender_id, r.recipient_id)
  ), candidates as (
    select p.id, p.username, p.display_name, p.avatar_url, count(distinct mf.friend_id)::bigint as mutual_count
    from public.profiles p
    left join public.tikora_friend_requests r
      on r.status = 'accepted'
      and (r.sender_id = p.id or r.recipient_id = p.id)
    left join my_friends mf
      on mf.friend_id = case when r.sender_id = p.id then r.recipient_id else r.sender_id end
    where auth.uid() is not null and p.id <> auth.uid()
      and public.is_tikora_account_active(p.id)
      and not public.is_tikora_user_blocked(p.id)
      and coalesce((select allow_profile_suggestions from public.tikora_relationship_preferences rp where rp.user_id = p.id), true)
      and not exists (select 1 from public.tikora_friend_requests fr where fr.status in ('pending','accepted') and ((fr.sender_id = auth.uid() and fr.recipient_id = p.id) or (fr.sender_id = p.id and fr.recipient_id = auth.uid())))
    group by p.id, p.username, p.display_name, p.avatar_url
  )
  select c.id, c.username, c.display_name, c.avatar_url,
    case when coalesce((select rp.show_mutual_connections from public.tikora_relationship_preferences rp where rp.user_id = c.id), true) then c.mutual_count else 0 end
  from candidates c
  where c.mutual_count > 0
  order by c.mutual_count desc, c.username
  limit greatest(1, least(coalesce(p_limit, 20), 50));
$$;
revoke all on function public.get_tikora_friend_suggestions(integer) from public, anon;
grant execute on function public.get_tikora_friend_suggestions(integer) to authenticated;

create or replace function public.is_tikora_profile_private(p_profile_id uuid)
returns boolean language sql stable security definer set search_path = '' set row_security = off
as $$
  select coalesce((select ap.profile_private from public.account_preferences ap where ap.user_id = p_profile_id), false);
$$;
revoke all on function public.is_tikora_profile_private(uuid) from public, anon;
grant execute on function public.is_tikora_profile_private(uuid) to authenticated;

-- Direct client inserts cannot bypass private-account follow requests. The SECURITY DEFINER
-- request/approval RPCs remain the only route that can create private-account follows.
drop policy if exists "users can follow from their own account" on public.follows;
create policy "users can follow from their own account"
  on public.follows for insert to authenticated
  with check (
    follower_id = (select auth.uid())
    and follower_id <> followed_id
    and not public.is_tikora_user_blocked(followed_id)
    and not public.is_tikora_profile_private(followed_id)
  );

-- A block invalidates pending requests in both directions immediately.
create or replace function public.cleanup_tikora_relationship_requests_on_block()
returns trigger language plpgsql security definer set search_path = '' set row_security = off
as $$
begin
  update public.tikora_friend_requests set status = 'cancelled', responded_at = now()
    where status = 'pending' and (
      (sender_id = new.blocker_id and recipient_id = new.blocked_id)
      or (sender_id = new.blocked_id and recipient_id = new.blocker_id)
    );
  update public.tikora_follow_requests set status = 'cancelled', responded_at = now()
    where status = 'pending' and (
      (requester_id = new.blocker_id and target_id = new.blocked_id)
      or (requester_id = new.blocked_id and target_id = new.blocker_id)
    );
  return new;
end;
$$;
revoke all on function public.cleanup_tikora_relationship_requests_on_block() from public, anon, authenticated;
drop trigger if exists tikora_cleanup_relationship_requests_on_block on public.blocks;
create trigger tikora_cleanup_relationship_requests_on_block after insert on public.blocks
  for each row execute function public.cleanup_tikora_relationship_requests_on_block();

-- Explicit friend-only audience. A friend is an accepted friend request, not a mutual follow.
create or replace function public.is_tikora_friend(p_peer_id uuid)
returns boolean language sql stable security definer set search_path = '' set row_security = off
as $$
  select auth.uid() is not null and p_peer_id is not null and p_peer_id <> auth.uid()
    and not public.is_tikora_user_blocked(p_peer_id)
    and exists (select 1 from public.tikora_friend_requests r where r.status = 'accepted'
      and ((r.sender_id = auth.uid() and r.recipient_id = p_peer_id) or (r.sender_id = p_peer_id and r.recipient_id = auth.uid())));
$$;
revoke all on function public.is_tikora_friend(uuid) from public, anon;
grant execute on function public.is_tikora_friend(uuid) to authenticated;

alter table public.posts drop constraint if exists posts_visibility_check;
alter table public.posts add constraint posts_visibility_check check (visibility in ('public', 'followers', 'friends', 'private'));

drop policy if exists "public posts are visible" on public.posts;
create policy "public posts are visible" on public.posts for select to anon, authenticated
using (not public.is_tikora_user_blocked(author_id) and (
  author_id = (select auth.uid()) or visibility = 'public'
  or (visibility = 'followers' and exists (select 1 from public.follows f where f.follower_id = (select auth.uid()) and f.followed_id = posts.author_id))
  or (visibility = 'friends' and public.is_tikora_friend(author_id))
));

drop policy if exists "reposts are visible with their source post" on public.post_reposts;
create policy "reposts are visible with their source post" on public.post_reposts for select to authenticated
using (user_id = (select auth.uid()) or exists (select 1 from public.posts p where p.id = post_id
  and (p.author_id = (select auth.uid()) or p.visibility = 'public'
    or (p.visibility = 'followers' and exists (select 1 from public.follows f where f.follower_id = (select auth.uid()) and f.followed_id = p.author_id))
    or (p.visibility = 'friends' and public.is_tikora_friend(p.author_id)))));

drop policy if exists "users create their own reposts" on public.post_reposts;
create policy "users create their own reposts" on public.post_reposts for insert to authenticated
with check (user_id = (select auth.uid()) and exists (select 1 from public.posts p where p.id = post_id
  and (p.author_id = (select auth.uid()) or p.visibility = 'public'
    or (p.visibility = 'followers' and exists (select 1 from public.follows f where f.follower_id = (select auth.uid()) and f.followed_id = p.author_id))
    or (p.visibility = 'friends' and public.is_tikora_friend(p.author_id)))));

drop policy if exists "users create their own bookmarks" on public.post_bookmarks;
create policy "users create their own bookmarks" on public.post_bookmarks for insert to authenticated
with check (user_id = (select auth.uid()) and exists (select 1 from public.posts p where p.id = post_id
  and (p.author_id = (select auth.uid()) or p.visibility = 'public'
    or (p.visibility = 'followers' and exists (select 1 from public.follows f where f.follower_id = (select auth.uid()) and f.followed_id = p.author_id))
    or (p.visibility = 'friends' and public.is_tikora_friend(p.author_id)))));

drop policy if exists "comments are visible" on public.comments;
create policy "comments are visible" on public.comments for select to anon, authenticated
using (exists (select 1 from public.posts p where p.id = post_id));
drop policy if exists "users can comment as themselves" on public.comments;
create policy "users can comment as themselves" on public.comments for insert to authenticated
with check (author_id = (select auth.uid()) and exists (select 1 from public.posts p where p.id = post_id));

drop policy if exists "Tikora post media visible to post audience" on storage.objects;
create policy "Tikora post media visible to post audience" on storage.objects for select to authenticated
using (bucket_id = 'tikora-media' and (
  ((storage.foldername(name))[1] = 'posts' and exists (select 1 from public.posts p where p.media_path = storage.objects.name
    and (p.author_id = (select auth.uid()) or p.visibility = 'public'
      or (p.visibility = 'followers' and exists (select 1 from public.follows f where f.follower_id = (select auth.uid()) and f.followed_id = p.author_id))
      or (p.visibility = 'friends' and public.is_tikora_friend(p.author_id)))))
  or ((storage.foldername(name))[1] = 'comments' and exists (select 1 from public.comments c join public.posts p on p.id = c.post_id
    where c.media_path = storage.objects.name and (p.author_id = (select auth.uid()) or p.visibility = 'public'
      or (p.visibility = 'followers' and exists (select 1 from public.follows f where f.follower_id = (select auth.uid()) and f.followed_id = p.author_id))
      or (p.visibility = 'friends' and public.is_tikora_friend(p.author_id)))))
  or ((storage.foldername(name))[1] = 'messages' and exists (select 1 from public.dm_messages m where m.media_path = storage.objects.name
    and (m.sender_id = (select auth.uid()) or m.recipient_id = (select auth.uid()))))
  or ((storage.foldername(name))[1] = 'profiles' and exists (select 1 from public.profiles p where p.avatar_path = storage.objects.name or p.cover_path = storage.objects.name))
));

create or replace function public.get_tikora_discovery_feed(
  p_feed text default 'for_you',
  p_limit integer default 20,
  p_offset integer default 0
)
returns table(
  post_id uuid,
  author_id uuid,
  username text,
  display_name text,
  avatar_url text,
  body text,
  topic text,
  hashtags text[],
  content_format text,
  media_type text,
  media_path text,
  published_at timestamptz,
  likes_count bigint,
  comments_count bigint,
  reposts_count bigint,
  views_count bigint,
  rank_score numeric
)
language sql
stable
security definer
set search_path = ''
set row_security = off
as $$
with viewer as (
  select
    auth.uid() user_id,
    coalesce(
      (select ap.personalized_content
       from public.account_preferences ap
       where ap.user_id = auth.uid()),
      true
    ) personalized
),
prefs as (
  select coalesce(rp.interest_topics, array[]::text[]) topics
  from public.user_recommendation_preferences rp
  where rp.user_id = auth.uid()
),
candidates as (
  select
    p.id,
    p.author_id,
    p.body,
    p.topic,
    p.hashtags,
    p.content_format,
    p.media_type,
    p.media_path,
    coalesce(p.published_at, p.created_at) published_at,
    pr.username,
    pr.display_name,
    pr.avatar_url,
    coalesce(l.like_count, 0)::bigint likes_count,
    coalesce(c.comment_count, 0)::bigint comments_count,
    coalesce(r.repost_count, 0)::bigint reposts_count,
    coalesce(v.view_count, 0)::bigint views_count,
    coalesce(v.watch_seconds, 0)::bigint watch_seconds,
    coalesce(l.unique_likers, 0)::bigint unique_likers,
    coalesce(c.unique_commenters, 0)::bigint unique_commenters,
    coalesce(r.unique_reposters, 0)::bigint unique_reposters,
    exists(
      select 1 from public.follows f
      where f.follower_id = auth.uid() and f.followed_id = p.author_id
    ) follows_author,
    public.is_tikora_friend(p.author_id) mutual_friend,
    exists(
      select 1 from public.post_likes pl
      where pl.post_id = p.id and pl.user_id = auth.uid()
    ) viewer_liked,
    exists(
      select 1 from public.post_view_events pe
      where pe.post_id = p.id and pe.user_id = auth.uid()
    ) viewer_watched,
    private.is_tikora_suspicious_post_engagement(p.id) suspicious_engagement
  from public.posts p
  join public.profiles pr on pr.id = p.author_id
  left join lateral (
    select
      count(*)::bigint like_count,
      count(distinct user_id)::bigint unique_likers
    from public.post_likes
    where post_id = p.id
  ) l on true
  left join lateral (
    select
      count(*)::bigint comment_count,
      count(distinct author_id)::bigint unique_commenters
    from public.comments
    where post_id = p.id
  ) c on true
  left join lateral (
    select
      count(*)::bigint repost_count,
      count(distinct user_id)::bigint unique_reposters
    from public.post_reposts
    where post_id = p.id
  ) r on true
  left join lateral (
    select
      count(distinct user_id)::bigint view_count,
      coalesce(sum(watch_ms), 0)::bigint / 1000 watch_seconds
    from public.post_view_events
    where post_id = p.id
  ) v on true
  cross join viewer
  where auth.uid() is not null
    and p.status = 'published'
    and coalesce(p.published_at, p.created_at) <= now()
    and p.author_id <> auth.uid()
    and public.is_tikora_account_active(p.author_id)
    and not public.is_tikora_user_blocked(p.author_id)
    and (
      not coalesce(
        (select ap.profile_private
         from public.account_preferences ap
         where ap.user_id = p.author_id),
        false
      )
      or exists(
        select 1 from public.follows f
        where f.follower_id = auth.uid() and f.followed_id = p.author_id
      )
      or public.is_tikora_friend(p.author_id)
    )
    and (
      p.visibility = 'public'
      or (
        p.visibility = 'followers'
        and exists(
          select 1 from public.follows f
          where f.follower_id = auth.uid() and f.followed_id = p.author_id
        )
      )
      or (p.visibility = 'friends' and public.is_tikora_friend(p.author_id))
    )
    and (
      p_feed not in ('following', 'friends')
      or (
        p_feed = 'following'
        and exists(
          select 1 from public.follows f
          where f.follower_id = auth.uid() and f.followed_id = p.author_id
        )
      )
      or (p_feed = 'friends' and public.is_tikora_friend(p.author_id))
    )
    and not exists(
      select 1
      from public.post_recommendation_feedback fb
      where fb.user_id = auth.uid()
        and (
          fb.post_id = p.id
          or (
            fb.feedback_type = 'hide_creator'
            and exists(
              select 1 from public.posts hidden
              where hidden.id = fb.post_id
                and hidden.author_id = p.author_id
            )
          )
        )
    )
    and (
      p_feed not in ('explore', 'trending')
      or coalesce(p.published_at, p.created_at) >= now() - interval '30 days'
    )
    and p_feed in ('for_you', 'following', 'friends', 'explore', 'trending')
),
scored as (
  select
    candidates.*,
    (
      ln(
        1
        + unique_likers * 2
        + unique_commenters * 3
        + unique_reposters * 4
        + views_count * 0.25
        + watch_seconds * 0.02
      )
      * exp(
        -greatest(
          0,
          extract(epoch from (now() - published_at)) / 86400.0
        ) / 5.0
      )
      -- Viewer-specific affinity and fatigue signals are ignored when the user opts out.
      * case
          when (select personalized from viewer) and follows_author then 1.35
          else 1.0
        end
      * case
          when (select personalized from viewer) and mutual_friend then 1.15
          else 1.0
        end
      * case
          when (select personalized from viewer) and viewer_liked then 0.65
          else 1.0
        end
      * case
          when (select personalized from viewer) and viewer_watched then 0.85
          else 1.0
        end
      * case
          when unique_commenters = 0 then 0.9
          when comments_count > unique_commenters * 5 then 0.75
          else 1.0
        end
      * case
          when (select personalized from viewer)
            and lower(topic) = any(coalesce((select topics from prefs), array[]::text[]))
          then 1.25
          else 1.0
        end
      -- Content-integrity controls are not disabled by the personalization preference.
      * case when suspicious_engagement then 0.10 else 1.0 end
    )::numeric computed_score
  from candidates
)
select
  id,
  author_id,
  username,
  display_name,
  avatar_url,
  body,
  topic,
  hashtags,
  content_format,
  media_type,
  media_path,
  published_at,
  likes_count,
  comments_count,
  reposts_count,
  views_count,
  computed_score
from scored
order by
  case when p_feed in ('following', 'friends') then published_at end desc,
  case when p_feed in ('for_you', 'explore', 'trending') then computed_score end desc,
  published_at desc,
  id
limit greatest(1, least(coalesce(p_limit, 20), 50))
offset greatest(0, least(coalesce(p_offset, 0), 5000));
$$;
revoke all on function public.get_tikora_discovery_feed(text, integer, integer)
  from public, anon;
grant execute on function public.get_tikora_discovery_feed(text, integer, integer)
  to authenticated;

comment on function public.get_tikora_discovery_feed(text, integer, integer) is
'Ranks published Tikora content while respecting personalized_content opt-out for all viewer-specific ranking signals; aggregate popularity, recency, privacy, block and integrity protections remain enforced.';



-- Public profile friendship counts and lists now reflect accepted friend requests,
-- not the separate mutual-follow relationship.
create or replace function public.get_tikora_public_profile_friend_count(p_profile_id uuid)
returns bigint language sql stable security definer set search_path = '' set row_security = off
as $$
  select count(*)::bigint
  from public.tikora_friend_requests r
  where r.status = 'accepted'
    and (r.sender_id = p_profile_id or r.recipient_id = p_profile_id)
    and not public.is_tikora_user_blocked(case when r.sender_id = p_profile_id then r.recipient_id else r.sender_id end)
    and (auth.uid() = p_profile_id or coalesce((select rp.show_friends from public.tikora_relationship_preferences rp where rp.user_id = p_profile_id), true))
    and (not public.is_tikora_profile_private(p_profile_id) or auth.uid() = p_profile_id or exists (select 1 from public.follows f where f.follower_id = auth.uid() and f.followed_id = p_profile_id));
$$;
revoke all on function public.get_tikora_public_profile_friend_count(uuid) from public, anon;
grant execute on function public.get_tikora_public_profile_friend_count(uuid) to authenticated;

create or replace function public.get_tikora_public_profile_friends(p_profile_id uuid)
returns table (friend_id uuid)
language sql stable security definer set search_path = '' set row_security = off
as $$
  select case when r.sender_id = p_profile_id then r.recipient_id else r.sender_id end
  from public.tikora_friend_requests r
  where r.status = 'accepted'
    and (r.sender_id = p_profile_id or r.recipient_id = p_profile_id)
    and not public.is_tikora_user_blocked(case when r.sender_id = p_profile_id then r.recipient_id else r.sender_id end)
    and (auth.uid() = p_profile_id or coalesce((select rp.show_friends from public.tikora_relationship_preferences rp where rp.user_id = p_profile_id), true))
    and (not public.is_tikora_profile_private(p_profile_id) or auth.uid() = p_profile_id or exists (select 1 from public.follows f where f.follower_id = auth.uid() and f.followed_id = p_profile_id))
  order by r.created_at desc;
$$;
revoke all on function public.get_tikora_public_profile_friends(uuid) from public, anon;
grant execute on function public.get_tikora_public_profile_friends(uuid) to authenticated;

create or replace function public.get_tikora_public_profile_relationship_counts(p_profile_id uuid)
returns table (followers_count bigint, following_count bigint, friends_count bigint)
language sql stable security definer set search_path = '' set row_security = off
as $$
  select
    case when auth.uid() = p_profile_id or (coalesce((select rp.show_followers from public.tikora_relationship_preferences rp where rp.user_id = p_profile_id), true) and (not public.is_tikora_profile_private(p_profile_id) or auth.uid() = p_profile_id or exists (select 1 from public.follows f where f.follower_id = auth.uid() and f.followed_id = p_profile_id))) then (select count(*)::bigint from public.follows f where f.followed_id = p_profile_id and not public.is_tikora_user_blocked(f.follower_id)) else 0::bigint end,
    case when auth.uid() = p_profile_id or (coalesce((select rp.show_following from public.tikora_relationship_preferences rp where rp.user_id = p_profile_id), true) and (not public.is_tikora_profile_private(p_profile_id) or auth.uid() = p_profile_id or exists (select 1 from public.follows f where f.follower_id = auth.uid() and f.followed_id = p_profile_id))) then (select count(*)::bigint from public.follows f where f.follower_id = p_profile_id and not public.is_tikora_user_blocked(f.followed_id)) else 0::bigint end,
    public.get_tikora_public_profile_friend_count(p_profile_id);
$$;
revoke all on function public.get_tikora_public_profile_relationship_counts(uuid) from public, anon;
grant execute on function public.get_tikora_public_profile_relationship_counts(uuid) to authenticated;

create or replace function public.get_tikora_public_profile_relationships(p_profile_id uuid, p_relationship text)
returns table (related_profile_id uuid)
language plpgsql stable security definer set search_path = '' set row_security = off
as $$
declare v_visible boolean := false;
begin
  if auth.uid() is null then raise exception 'Sign in to view relationship lists'; end if;
  if p_relationship not in ('followers','following','friends') then raise exception 'Choose a valid relationship list'; end if;
  if public.is_tikora_user_blocked(p_profile_id) then return; end if;
  v_visible := auth.uid() = p_profile_id
    or (not public.is_tikora_profile_private(p_profile_id) and case p_relationship
      when 'followers' then coalesce((select rp.show_followers from public.tikora_relationship_preferences rp where rp.user_id = p_profile_id), true)
      when 'following' then coalesce((select rp.show_following from public.tikora_relationship_preferences rp where rp.user_id = p_profile_id), true)
      else coalesce((select rp.show_friends from public.tikora_relationship_preferences rp where rp.user_id = p_profile_id), true) end)
    or (exists (select 1 from public.follows f where f.follower_id = auth.uid() and f.followed_id = p_profile_id) and case p_relationship
      when 'followers' then coalesce((select rp.show_followers from public.tikora_relationship_preferences rp where rp.user_id = p_profile_id), true)
      when 'following' then coalesce((select rp.show_following from public.tikora_relationship_preferences rp where rp.user_id = p_profile_id), true)
      else coalesce((select rp.show_friends from public.tikora_relationship_preferences rp where rp.user_id = p_profile_id), true) end);
  if not v_visible then return; end if;
  if p_relationship = 'followers' then
    return query select f.follower_id from public.follows f where f.followed_id = p_profile_id and not public.is_tikora_user_blocked(f.follower_id) order by f.created_at desc;
  elsif p_relationship = 'following' then
    return query select f.followed_id from public.follows f where f.follower_id = p_profile_id and not public.is_tikora_user_blocked(f.followed_id) order by f.created_at desc;
  else
    return query select fr.friend_id from public.get_tikora_public_profile_friends(p_profile_id) fr;
  end if;
end;
$$;
revoke all on function public.get_tikora_public_profile_relationships(uuid, text) from public, anon;
grant execute on function public.get_tikora_public_profile_relationships(uuid, text) to authenticated;

-- Do not expose the global follow graph through direct table reads. The owner can
-- still read their own incoming/outgoing rows; public lists use the privacy-aware RPC.
drop policy if exists "follows are visible" on public.follows;
create policy "users read their own follow edges" on public.follows
  for select to authenticated using (follower_id = (select auth.uid()) or followed_id = (select auth.uid()));

commit;