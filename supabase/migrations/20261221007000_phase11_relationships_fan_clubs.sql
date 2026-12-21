-- Phase 11: separate friend, follow, follower and Fan Club relationship systems.
begin;

alter table public.profiles add column if not exists is_private boolean not null default false;
update public.profiles p set is_private=coalesce(a.profile_private,false)
from public.account_preferences a where a.user_id=p.id and p.is_private is distinct from coalesce(a.profile_private,false);
create index if not exists profiles_private_account_idx on public.profiles(is_private) where is_private;

create table if not exists public.friend_requests (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.profiles(id) on delete cascade,
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','accepted','rejected','cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  responded_at timestamptz,
  constraint friend_requests_not_self check (sender_id <> recipient_id),
  constraint friend_requests_unique_pair unique (sender_id,recipient_id)
);
create index if not exists friend_requests_recipient_status_idx on public.friend_requests(recipient_id,status,created_at desc);
create index if not exists friend_requests_sender_status_idx on public.friend_requests(sender_id,status,created_at desc);
alter table public.friend_requests enable row level security;
revoke all on public.friend_requests from public,anon,authenticated;
grant select on public.friend_requests to authenticated;
create policy friend_requests_participant_read on public.friend_requests for select to authenticated
 using (sender_id=(select auth.uid()) or recipient_id=(select auth.uid()));

create table if not exists public.follow_requests (
 id uuid primary key default gen_random_uuid(),
 follower_id uuid not null references public.profiles(id) on delete cascade,
 followed_id uuid not null references public.profiles(id) on delete cascade,
 status text not null default 'pending' check(status in ('pending','accepted','rejected','cancelled')),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 responded_at timestamptz,
 constraint follow_requests_not_self check(follower_id<>followed_id),
 constraint follow_requests_unique_pair unique(follower_id,followed_id)
);
create index if not exists follow_requests_target_status_idx on public.follow_requests(followed_id,status,created_at desc);
alter table public.follow_requests enable row level security;
revoke all on public.follow_requests from public,anon,authenticated;
grant select on public.follow_requests to authenticated;
create policy follow_requests_participant_read on public.follow_requests for select to authenticated
 using(follower_id=(select auth.uid()) or followed_id=(select auth.uid()));

create table if not exists public.follow_lists (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references public.profiles(id) on delete cascade,
 name text not null check(char_length(trim(name)) between 1 and 60),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique(owner_id,name)
);
create table if not exists public.follow_list_members (
 list_id uuid not null references public.follow_lists(id) on delete cascade,
 owner_id uuid not null references public.profiles(id) on delete cascade,
 followed_id uuid not null references public.profiles(id) on delete cascade,
 created_at timestamptz not null default now(),
 primary key(list_id,followed_id),
 constraint follow_list_not_self check(owner_id<>followed_id)
);
create index if not exists follow_list_members_owner_idx on public.follow_list_members(owner_id,followed_id);
alter table public.follow_lists enable row level security;
alter table public.follow_list_members enable row level security;
revoke all on public.follow_lists,public.follow_list_members from public,anon,authenticated;
grant select,insert,update,delete on public.follow_lists,public.follow_list_members to authenticated;
create policy follow_lists_owner_all on public.follow_lists for all to authenticated
 using(owner_id=(select auth.uid())) with check(owner_id=(select auth.uid()));
create policy follow_list_members_owner_all on public.follow_list_members for all to authenticated
 using(owner_id=(select auth.uid())) with check(owner_id=(select auth.uid()));

-- Friend-only post visibility is distinct from follower access.
alter table public.posts drop constraint if exists posts_visibility_check;
alter table public.posts add constraint posts_visibility_check check(visibility in ('public','followers','friends','private'));
drop policy if exists "public posts are visible" on public.posts;
create policy "public posts are visible" on public.posts for select to anon,authenticated
 using(not public.is_tikora_user_blocked(author_id) and (
  author_id=(select auth.uid())
  or visibility='public'
  or (visibility='followers' and exists(select 1 from public.follows f where f.follower_id=(select auth.uid()) and f.followed_id=posts.author_id))
  or (visibility='friends' and exists(select 1 from public.friend_requests r where r.status='accepted'
    and ((r.sender_id=(select auth.uid()) and r.recipient_id=posts.author_id)
      or (r.recipient_id=(select auth.uid()) and r.sender_id=posts.author_id))))
 ));

-- Private follow requests never create a follows row until the target accepts.
drop policy if exists "active accounts can create follows" on public.follows;
drop policy if exists "users can follow from their own account" on public.follows;
create policy "users can follow from their own account" on public.follows for insert to authenticated
 with check(follower_id=(select auth.uid()) and follower_id<>followed_id
   and not public.is_tikora_user_blocked(followed_id)
   and exists(select 1 from public.profiles p where p.id=followed_id and p.is_private=false));

create or replace function public.request_tikora_follow(p_target_id uuid)
returns text language plpgsql security definer set search_path='' set row_security=off as $$
declare v_user uuid:=auth.uid(); v_private boolean;
begin
 if v_user is null then raise exception 'Sign in to follow accounts'; end if;
 if p_target_id is null or p_target_id=v_user or public.is_tikora_user_blocked(p_target_id) then raise exception 'This account is unavailable'; end if;
 select is_private into v_private from public.profiles where id=p_target_id;
 if not found then raise exception 'This account is unavailable'; end if;
 if not v_private then
   insert into public.follows(follower_id,followed_id) values(v_user,p_target_id) on conflict do nothing;
   return 'following';
 end if;
 insert into public.follow_requests(follower_id,followed_id,status,updated_at)
 values(v_user,p_target_id,'pending',now())
 on conflict(follower_id,followed_id) do update set status='pending',updated_at=now(),responded_at=null
 where public.follow_requests.status in ('rejected','cancelled');
 insert into public.user_notifications(user_id,notification_type,title,body,reference_id)
 values(p_target_id,'follow_request','New follow request','Someone requested to follow your private account.',null);
 return 'requested';
end $$;
revoke all on function public.request_tikora_follow(uuid) from public,anon;
grant execute on function public.request_tikora_follow(uuid) to authenticated;

create or replace function public.respond_tikora_follow_request(p_request_id uuid,p_accept boolean)
returns boolean language plpgsql security definer set search_path='' set row_security=off as $$
declare v_request public.follow_requests%rowtype;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 select * into v_request from public.follow_requests where id=p_request_id and followed_id=auth.uid() and status='pending' for update;
 if not found then raise exception 'Follow request not found or already handled'; end if;
 update public.follow_requests set status=case when p_accept then 'accepted' else 'rejected' end,updated_at=now(),responded_at=now() where id=p_request_id;
 if p_accept then
  if public.is_tikora_user_blocked(v_request.follower_id) then raise exception 'This account is unavailable'; end if;
  insert into public.follows(follower_id,followed_id) values(v_request.follower_id,v_request.followed_id) on conflict do nothing;
 end if;
 insert into public.user_notifications(user_id,notification_type,title,body,reference_id)
 values(v_request.follower_id,'follow_request_response',case when p_accept then 'Follow request accepted' else 'Follow request declined' end,
 case when p_accept then 'Your follow request was accepted.' else 'Your follow request was declined.' end,p_request_id);
 return true;
end $$;
revoke all on function public.respond_tikora_follow_request(uuid,boolean) from public,anon;
grant execute on function public.respond_tikora_follow_request(uuid,boolean) to authenticated;

create or replace function public.send_tikora_friend_request(p_target_id uuid)
returns uuid language plpgsql security definer set search_path='' set row_security=off as $$
declare v_user uuid:=auth.uid(); v_id uuid;
begin
 if v_user is null then raise exception 'Authentication required'; end if;
 if p_target_id is null or p_target_id=v_user or public.is_tikora_user_blocked(p_target_id) then raise exception 'This account is unavailable'; end if;
 if exists(select 1 from public.friend_requests r where r.sender_id=p_target_id and r.recipient_id=v_user and r.status='pending') then
   raise exception 'This person has already sent you a friend request';
 end if;
 insert into public.friend_requests(sender_id,recipient_id)
 values(v_user,p_target_id) on conflict(sender_id,recipient_id) do update
 set status='pending',updated_at=now(),responded_at=null
 where public.friend_requests.status in ('rejected','cancelled')
 returning id into v_id;
 if v_id is null then raise exception 'A friend request is already active'; end if;
 insert into public.user_notifications(user_id,notification_type,title,body,reference_id)
 values(p_target_id,'friend_request','New friend request','Someone sent you a friend request.',v_id);
 return v_id;
end $$;
revoke all on function public.send_tikora_friend_request(uuid) from public,anon;
grant execute on function public.send_tikora_friend_request(uuid) to authenticated;

create or replace function public.respond_tikora_friend_request(p_request_id uuid,p_accept boolean)
returns boolean language plpgsql security definer set search_path='' set row_security=off as $$
declare v_request public.friend_requests%rowtype;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 select * into v_request from public.friend_requests where id=p_request_id and recipient_id=auth.uid() and status='pending' for update;
 if not found then raise exception 'Friend request not found or already handled'; end if;
 if public.is_tikora_user_blocked(v_request.sender_id) then raise exception 'This account is unavailable'; end if;
 update public.friend_requests set status=case when p_accept then 'accepted' else 'rejected' end,updated_at=now(),responded_at=now() where id=p_request_id;
 insert into public.user_notifications(user_id,notification_type,title,body,reference_id)
 values(v_request.sender_id,'friend_request_response',case when p_accept then 'Friend request accepted' else 'Friend request declined' end,
 case when p_accept then 'Your friend request was accepted.' else 'Your friend request was declined.' end,p_request_id);
 return true;
end $$;
revoke all on function public.respond_tikora_friend_request(uuid,boolean) from public,anon;
grant execute on function public.respond_tikora_friend_request(uuid,boolean) to authenticated;

create or replace function public.get_tikora_mutual_friends(p_peer_id uuid)
returns table(user_id uuid,username text,display_name text,avatar_url text)
language sql stable security definer set search_path='' set row_security=off as $$
 select p.id,p.username,p.display_name,p.avatar_url from public.profiles p
 where auth.uid() is not null and p.id<>auth.uid()
 and exists(select 1 from public.friend_requests a where a.status='accepted'
   and ((a.sender_id=auth.uid() and a.recipient_id=p.id) or (a.recipient_id=auth.uid() and a.sender_id=p.id)))
 and exists(select 1 from public.friend_requests b where b.status='accepted'
   and ((b.sender_id=p_peer_id and b.recipient_id=p.id) or (b.recipient_id=p_peer_id and b.sender_id=p.id)))
 and not public.is_tikora_user_blocked(p.id)
 order by p.display_name limit 100;
$$;
revoke all on function public.get_tikora_mutual_friends(uuid) from public,anon;
grant execute on function public.get_tikora_mutual_friends(uuid) to authenticated;

-- Fan Club privacy, branding and creator-managed events build on the existing club system.
-- Remove direct membership insertion so private clubs cannot be joined by bypassing requests.
drop policy if exists "users may join an enabled fan club as themselves" on public.fan_club_memberships;

-- Fan Club privacy fields must exist before policies and directory functions reference them.
alter table public.fan_clubs
 add column if not exists visibility text not null default 'public' check(visibility in ('public','private')),
 add column if not exists rules text not null default '' check(char_length(rules)<=5000),
 add column if not exists banner_url text,
 add column if not exists accent_color text not null default '#6D5DFB' check(accent_color ~ '^#[0-9A-Fa-f]{6}$'),
 add column if not exists allow_member_discussions boolean not null default true;

-- Private clubs are visible only to their creator and approved members.
drop policy if exists "fan clubs visible when enabled, owned or joined" on public.fan_clubs;
create policy "fan clubs visible when enabled, owned or joined" on public.fan_clubs for select to authenticated
 using(enabled=true and (visibility='public' or creator_id=(select auth.uid()) or public.is_tikora_fan_club_member(id)));

create or replace function public.get_tikora_fan_club_directory()
returns table(id uuid,creator_id uuid,name text,description text,creator_name text,username text,avatar_url text,member_count bigint,is_member boolean,enabled boolean)
language sql stable security definer set search_path='' set row_security=off as $$
 select c.id,c.creator_id,c.name,c.description,p.display_name,p.username,p.avatar_url,
  (select count(*) from public.fan_club_memberships m where m.fan_club_id=c.id),
  exists(select 1 from public.fan_club_memberships mine where mine.fan_club_id=c.id and mine.user_id=auth.uid()),c.enabled
 from public.fan_clubs c join public.profiles p on p.id=c.creator_id
 where c.enabled=true and (c.visibility='public' or c.creator_id=auth.uid() or public.is_tikora_fan_club_member(c.id))
 order by c.created_at desc;
$$;
revoke all on function public.get_tikora_fan_club_directory() from public,anon;
grant execute on function public.get_tikora_fan_club_directory() to authenticated;

create table if not exists public.fan_club_membership_requests(
 id uuid primary key default gen_random_uuid(),
 fan_club_id uuid not null references public.fan_clubs(id) on delete cascade,
 user_id uuid not null references public.profiles(id) on delete cascade,
 status text not null default 'pending' check(status in ('pending','approved','rejected','cancelled')),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique(fan_club_id,user_id)
);
create index if not exists fan_club_membership_requests_status_idx on public.fan_club_membership_requests(fan_club_id,status,created_at desc);
alter table public.fan_club_membership_requests enable row level security;
revoke all on public.fan_club_membership_requests from public,anon,authenticated;
grant select on public.fan_club_membership_requests to authenticated;
create policy fan_club_membership_requests_participant_read on public.fan_club_membership_requests for select to authenticated
 using(user_id=(select auth.uid()) or exists(select 1 from public.fan_clubs c where c.id=fan_club_id and c.creator_id=(select auth.uid())));

create table if not exists public.fan_club_events(
 id uuid primary key default gen_random_uuid(),
 fan_club_id uuid not null references public.fan_clubs(id) on delete cascade,
 created_by uuid not null references public.profiles(id) on delete cascade,
 title text not null check(char_length(trim(title)) between 1 and 140),
 description text not null default '' check(char_length(description)<=3000),
 starts_at timestamptz not null,
 ends_at timestamptz,
 event_type text not null default 'community' check(event_type in ('community','competition','live','battle')),
 created_at timestamptz not null default now(),
 check(ends_at is null or ends_at>starts_at)
);
create index if not exists fan_club_events_schedule_idx on public.fan_club_events(fan_club_id,starts_at);
alter table public.fan_club_events enable row level security;
revoke all on public.fan_club_events from public,anon,authenticated;
grant select,insert,update,delete on public.fan_club_events to authenticated;
create policy fan_club_events_read_member on public.fan_club_events for select to authenticated
 using(exists(select 1 from public.fan_club_memberships m where m.fan_club_id=fan_club_events.fan_club_id and m.user_id=(select auth.uid()))
   or exists(select 1 from public.fan_clubs c where c.id=fan_club_events.fan_club_id and c.creator_id=(select auth.uid())));
create policy fan_club_events_owner_write on public.fan_club_events for all to authenticated
 using(exists(select 1 from public.fan_clubs c where c.id=fan_club_id and c.creator_id=(select auth.uid())))
 with check(exists(select 1 from public.fan_clubs c where c.id=fan_club_id and c.creator_id=(select auth.uid())));

create or replace function public.request_tikora_fan_club_membership(p_fan_club_id uuid)
returns text language plpgsql security definer set search_path='' set row_security=off as $$
declare v_user uuid:=auth.uid(); v_creator uuid; v_visibility text;
begin
 if v_user is null then raise exception 'Sign in to join a Fan Club'; end if;
 select creator_id,visibility into v_creator,v_visibility from public.fan_clubs where id=p_fan_club_id and enabled=true;
 if not found or v_creator=v_user or public.is_tikora_user_blocked(v_creator) then raise exception 'This Fan Club is unavailable'; end if;
 if exists(select 1 from public.fan_club_memberships where fan_club_id=p_fan_club_id and user_id=v_user) then return 'member'; end if;
 if v_visibility='public' then
   insert into public.fan_club_memberships(fan_club_id,user_id) values(p_fan_club_id,v_user) on conflict do nothing;
   insert into public.user_notifications(user_id,notification_type,title,body,reference_id)
   values(v_creator,'fan_club_member','New Fan Club member','Someone joined your Fan Club.',p_fan_club_id);
   return 'member';
 end if;
 insert into public.fan_club_membership_requests(fan_club_id,user_id,status,updated_at)
 values(p_fan_club_id,v_user,'pending',now())
 on conflict(fan_club_id,user_id) do update set status='pending',updated_at=now()
 where public.fan_club_membership_requests.status in ('rejected','cancelled');
 return 'requested';
end $$;
revoke all on function public.request_tikora_fan_club_membership(uuid) from public,anon;
grant execute on function public.request_tikora_fan_club_membership(uuid) to authenticated;

create or replace function public.respond_tikora_fan_club_membership(p_request_id uuid,p_accept boolean)
returns boolean language plpgsql security definer set search_path='' set row_security=off as $$
declare v_req public.fan_club_membership_requests%rowtype; v_creator uuid;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 select r.* into v_req from public.fan_club_membership_requests r
 join public.fan_clubs c on c.id=r.fan_club_id
 where r.id=p_request_id and c.creator_id=auth.uid() and r.status='pending' for update of r;
 if not found then raise exception 'Membership request not found or already handled'; end if;
 update public.fan_club_membership_requests set status=case when p_accept then 'approved' else 'rejected' end,updated_at=now() where id=p_request_id;
 if p_accept then
  insert into public.fan_club_memberships(fan_club_id,user_id) values(v_req.fan_club_id,v_req.user_id) on conflict do nothing;
 end if;
 insert into public.user_notifications(user_id,notification_type,title,body,reference_id)
 values(v_req.user_id,'fan_club_membership',case when p_accept then 'Fan Club request approved' else 'Fan Club request declined' end,
 case when p_accept then 'Your request to join the Fan Club was approved.' else 'Your request to join the Fan Club was declined.' end,v_req.fan_club_id);
 return true;
end $$;
revoke all on function public.respond_tikora_fan_club_membership(uuid,boolean) from public,anon;
grant execute on function public.respond_tikora_fan_club_membership(uuid,boolean) to authenticated;

commit;
),
 add column if not exists allow_member_discussions boolean not null default true;

-- Private clubs are visible only to their creator and approved members.
drop policy if exists "fan clubs visible when enabled, owned or joined" on public.fan_clubs;
create policy "fan clubs visible when enabled, owned or joined" on public.fan_clubs for select to authenticated
 using(enabled=true and (visibility='public' or creator_id=(select auth.uid()) or public.is_tikora_fan_club_member(id)));

create or replace function public.get_tikora_fan_club_directory()
returns table(id uuid,creator_id uuid,name text,description text,creator_name text,username text,avatar_url text,member_count bigint,is_member boolean,enabled boolean)
language sql stable security definer set search_path='' set row_security=off as $
 select c.id,c.creator_id,c.name,c.description,p.display_name,p.username,p.avatar_url,
  (select count(*) from public.fan_club_memberships m where m.fan_club_id=c.id),
  exists(select 1 from public.fan_club_memberships mine where mine.fan_club_id=c.id and mine.user_id=auth.uid()),c.enabled
 from public.fan_clubs c join public.profiles p on p.id=c.creator_id
 where c.enabled=true and (c.visibility='public' or c.creator_id=auth.uid() or public.is_tikora_fan_club_member(c.id))
 order by c.created_at desc;
$;
revoke all on function public.get_tikora_fan_club_directory() from public,anon;
grant execute on function public.get_tikora_fan_club_directory() to authenticated;

create table if not exists public.fan_club_membership_requests(
 id uuid primary key default gen_random_uuid(),
 fan_club_id uuid not null references public.fan_clubs(id) on delete cascade,
 user_id uuid not null references public.profiles(id) on delete cascade,
 status text not null default 'pending' check(status in ('pending','approved','rejected','cancelled')),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique(fan_club_id,user_id)
);
create index if not exists fan_club_membership_requests_status_idx on public.fan_club_membership_requests(fan_club_id,status,created_at desc);
alter table public.fan_club_membership_requests enable row level security;
revoke all on public.fan_club_membership_requests from public,anon,authenticated;
grant select on public.fan_club_membership_requests to authenticated;
create policy fan_club_membership_requests_participant_read on public.fan_club_membership_requests for select to authenticated
 using(user_id=(select auth.uid()) or exists(select 1 from public.fan_clubs c where c.id=fan_club_id and c.creator_id=(select auth.uid())));

create table if not exists public.fan_club_events(
 id uuid primary key default gen_random_uuid(),
 fan_club_id uuid not null references public.fan_clubs(id) on delete cascade,
 created_by uuid not null references public.profiles(id) on delete cascade,
 title text not null check(char_length(trim(title)) between 1 and 140),
 description text not null default '' check(char_length(description)<=3000),
 starts_at timestamptz not null,
 ends_at timestamptz,
 event_type text not null default 'community' check(event_type in ('community','competition','live','battle')),
 created_at timestamptz not null default now(),
 check(ends_at is null or ends_at>starts_at)
);
create index if not exists fan_club_events_schedule_idx on public.fan_club_events(fan_club_id,starts_at);
alter table public.fan_club_events enable row level security;
revoke all on public.fan_club_events from public,anon,authenticated;
grant select,insert,update,delete on public.fan_club_events to authenticated;
create policy fan_club_events_read_member on public.fan_club_events for select to authenticated
 using(exists(select 1 from public.fan_club_memberships m where m.fan_club_id=fan_club_events.fan_club_id and m.user_id=(select auth.uid()))
   or exists(select 1 from public.fan_clubs c where c.id=fan_club_events.fan_club_id and c.creator_id=(select auth.uid())));
create policy fan_club_events_owner_write on public.fan_club_events for all to authenticated
 using(exists(select 1 from public.fan_clubs c where c.id=fan_club_id and c.creator_id=(select auth.uid())))
 with check(exists(select 1 from public.fan_clubs c where c.id=fan_club_id and c.creator_id=(select auth.uid())));

create or replace function public.request_tikora_fan_club_membership(p_fan_club_id uuid)
returns text language plpgsql security definer set search_path='' set row_security=off as $$
declare v_user uuid:=auth.uid(); v_creator uuid; v_visibility text;
begin
 if v_user is null then raise exception 'Sign in to join a Fan Club'; end if;
 select creator_id,visibility into v_creator,v_visibility from public.fan_clubs where id=p_fan_club_id and enabled=true;
 if not found or v_creator=v_user or public.is_tikora_user_blocked(v_creator) then raise exception 'This Fan Club is unavailable'; end if;
 if exists(select 1 from public.fan_club_memberships where fan_club_id=p_fan_club_id and user_id=v_user) then return 'member'; end if;
 if v_visibility='public' then
   insert into public.fan_club_memberships(fan_club_id,user_id) values(p_fan_club_id,v_user) on conflict do nothing;
   insert into public.user_notifications(user_id,notification_type,title,body,reference_id)
   values(v_creator,'fan_club_member','New Fan Club member','Someone joined your Fan Club.',p_fan_club_id);
   return 'member';
 end if;
 insert into public.fan_club_membership_requests(fan_club_id,user_id,status,updated_at)
 values(p_fan_club_id,v_user,'pending',now())
 on conflict(fan_club_id,user_id) do update set status='pending',updated_at=now()
 where public.fan_club_membership_requests.status in ('rejected','cancelled');
 return 'requested';
end $$;
revoke all on function public.request_tikora_fan_club_membership(uuid) from public,anon;
grant execute on function public.request_tikora_fan_club_membership(uuid) to authenticated;

create or replace function public.respond_tikora_fan_club_membership(p_request_id uuid,p_accept boolean)
returns boolean language plpgsql security definer set search_path='' set row_security=off as $$
declare v_req public.fan_club_membership_requests%rowtype; v_creator uuid;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 select r.* into v_req from public.fan_club_membership_requests r
 join public.fan_clubs c on c.id=r.fan_club_id
 where r.id=p_request_id and c.creator_id=auth.uid() and r.status='pending' for update of r;
 if not found then raise exception 'Membership request not found or already handled'; end if;
 update public.fan_club_membership_requests set status=case when p_accept then 'approved' else 'rejected' end,updated_at=now() where id=p_request_id;
 if p_accept then
  insert into public.fan_club_memberships(fan_club_id,user_id) values(v_req.fan_club_id,v_req.user_id) on conflict do nothing;
 end if;
 insert into public.user_notifications(user_id,notification_type,title,body,reference_id)
 values(v_req.user_id,'fan_club_membership',case when p_accept then 'Fan Club request approved' else 'Fan Club request declined' end,
 case when p_accept then 'Your request to join the Fan Club was approved.' else 'Your request to join the Fan Club was declined.' end,v_req.fan_club_id);
 return true;
end $$;
revoke all on function public.respond_tikora_fan_club_membership(uuid,boolean) from public,anon;
grant execute on function public.respond_tikora_fan_club_membership(uuid,boolean) to authenticated;

commit;
),
 add column if not exists allow_member_discussions boolean not null default true;

-- Private clubs are visible only to their creator and approved members.
drop policy if exists "fan clubs visible when enabled, owned or joined" on public.fan_clubs;
create policy "fan clubs visible when enabled, owned or joined" on public.fan_clubs for select to authenticated
 using(enabled=true and (visibility='public' or creator_id=(select auth.uid()) or public.is_tikora_fan_club_member(id)));

create or replace function public.get_tikora_fan_club_directory()
returns table(id uuid,creator_id uuid,name text,description text,creator_name text,username text,avatar_url text,member_count bigint,is_member boolean,enabled boolean)
language sql stable security definer set search_path='' set row_security=off as $
 select c.id,c.creator_id,c.name,c.description,p.display_name,p.username,p.avatar_url,
  (select count(*) from public.fan_club_memberships m where m.fan_club_id=c.id),
  exists(select 1 from public.fan_club_memberships mine where mine.fan_club_id=c.id and mine.user_id=auth.uid()),c.enabled
 from public.fan_clubs c join public.profiles p on p.id=c.creator_id
 where c.enabled=true and (c.visibility='public' or c.creator_id=auth.uid() or public.is_tikora_fan_club_member(c.id))
 order by c.created_at desc;
$;
revoke all on function public.get_tikora_fan_club_directory() from public,anon;
grant execute on function public.get_tikora_fan_club_directory() to authenticated;

create table if not exists public.fan_club_membership_requests(
 id uuid primary key default gen_random_uuid(),
 fan_club_id uuid not null references public.fan_clubs(id) on delete cascade,
 user_id uuid not null references public.profiles(id) on delete cascade,
 status text not null default 'pending' check(status in ('pending','approved','rejected','cancelled')),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique(fan_club_id,user_id)
);
create index if not exists fan_club_membership_requests_status_idx on public.fan_club_membership_requests(fan_club_id,status,created_at desc);
alter table public.fan_club_membership_requests enable row level security;
revoke all on public.fan_club_membership_requests from public,anon,authenticated;
grant select on public.fan_club_membership_requests to authenticated;
create policy fan_club_membership_requests_participant_read on public.fan_club_membership_requests for select to authenticated
 using(user_id=(select auth.uid()) or exists(select 1 from public.fan_clubs c where c.id=fan_club_id and c.creator_id=(select auth.uid())));

create table if not exists public.fan_club_events(
 id uuid primary key default gen_random_uuid(),
 fan_club_id uuid not null references public.fan_clubs(id) on delete cascade,
 created_by uuid not null references public.profiles(id) on delete cascade,
 title text not null check(char_length(trim(title)) between 1 and 140),
 description text not null default '' check(char_length(description)<=3000),
 starts_at timestamptz not null,
 ends_at timestamptz,
 event_type text not null default 'community' check(event_type in ('community','competition','live','battle')),
 created_at timestamptz not null default now(),
 check(ends_at is null or ends_at>starts_at)
);
create index if not exists fan_club_events_schedule_idx on public.fan_club_events(fan_club_id,starts_at);
alter table public.fan_club_events enable row level security;
revoke all on public.fan_club_events from public,anon,authenticated;
grant select,insert,update,delete on public.fan_club_events to authenticated;
create policy fan_club_events_read_member on public.fan_club_events for select to authenticated
 using(exists(select 1 from public.fan_club_memberships m where m.fan_club_id=fan_club_events.fan_club_id and m.user_id=(select auth.uid()))
   or exists(select 1 from public.fan_clubs c where c.id=fan_club_events.fan_club_id and c.creator_id=(select auth.uid())));
create policy fan_club_events_owner_write on public.fan_club_events for all to authenticated
 using(exists(select 1 from public.fan_clubs c where c.id=fan_club_id and c.creator_id=(select auth.uid())))
 with check(exists(select 1 from public.fan_clubs c where c.id=fan_club_id and c.creator_id=(select auth.uid())));

create or replace function public.request_tikora_fan_club_membership(p_fan_club_id uuid)
returns text language plpgsql security definer set search_path='' set row_security=off as $$
declare v_user uuid:=auth.uid(); v_creator uuid; v_visibility text;
begin
 if v_user is null then raise exception 'Sign in to join a Fan Club'; end if;
 select creator_id,visibility into v_creator,v_visibility from public.fan_clubs where id=p_fan_club_id and enabled=true;
 if not found or v_creator=v_user or public.is_tikora_user_blocked(v_creator) then raise exception 'This Fan Club is unavailable'; end if;
 if exists(select 1 from public.fan_club_memberships where fan_club_id=p_fan_club_id and user_id=v_user) then return 'member'; end if;
 if v_visibility='public' then
   insert into public.fan_club_memberships(fan_club_id,user_id) values(p_fan_club_id,v_user) on conflict do nothing;
   insert into public.user_notifications(user_id,notification_type,title,body,reference_id)
   values(v_creator,'fan_club_member','New Fan Club member','Someone joined your Fan Club.',p_fan_club_id);
   return 'member';
 end if;
 insert into public.fan_club_membership_requests(fan_club_id,user_id,status,updated_at)
 values(p_fan_club_id,v_user,'pending',now())
 on conflict(fan_club_id,user_id) do update set status='pending',updated_at=now()
 where public.fan_club_membership_requests.status in ('rejected','cancelled');
 return 'requested';
end $$;
revoke all on function public.request_tikora_fan_club_membership(uuid) from public,anon;
grant execute on function public.request_tikora_fan_club_membership(uuid) to authenticated;

create or replace function public.respond_tikora_fan_club_membership(p_request_id uuid,p_accept boolean)
returns boolean language plpgsql security definer set search_path='' set row_security=off as $$
declare v_req public.fan_club_membership_requests%rowtype; v_creator uuid;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 select r.* into v_req from public.fan_club_membership_requests r
 join public.fan_clubs c on c.id=r.fan_club_id
 where r.id=p_request_id and c.creator_id=auth.uid() and r.status='pending' for update of r;
 if not found then raise exception 'Membership request not found or already handled'; end if;
 update public.fan_club_membership_requests set status=case when p_accept then 'approved' else 'rejected' end,updated_at=now() where id=p_request_id;
 if p_accept then
  insert into public.fan_club_memberships(fan_club_id,user_id) values(v_req.fan_club_id,v_req.user_id) on conflict do nothing;
 end if;
 insert into public.user_notifications(user_id,notification_type,title,body,reference_id)
 values(v_req.user_id,'fan_club_membership',case when p_accept then 'Fan Club request approved' else 'Fan Club request declined' end,
 case when p_accept then 'Your request to join the Fan Club was approved.' else 'Your request to join the Fan Club was declined.' end,v_req.fan_club_id);
 return true;
end $$;
revoke all on function public.respond_tikora_fan_club_membership(uuid,boolean) from public,anon;
grant execute on function public.respond_tikora_fan_club_membership(uuid,boolean) to authenticated;

commit;
),
 add column if not exists allow_member_discussions boolean not null default true;

-- Private clubs are visible only to their creator and approved members.
drop policy if exists "fan clubs visible when enabled, owned or joined" on public.fan_clubs;
create policy "fan clubs visible when enabled, owned or joined" on public.fan_clubs for select to authenticated
 using(enabled=true and (visibility='public' or creator_id=(select auth.uid()) or public.is_tikora_fan_club_member(id)));

create or replace function public.get_tikora_fan_club_directory()
returns table(id uuid,creator_id uuid,name text,description text,creator_name text,username text,avatar_url text,member_count bigint,is_member boolean,enabled boolean)
language sql stable security definer set search_path='' set row_security=off as $
 select c.id,c.creator_id,c.name,c.description,p.display_name,p.username,p.avatar_url,
  (select count(*) from public.fan_club_memberships m where m.fan_club_id=c.id),
  exists(select 1 from public.fan_club_memberships mine where mine.fan_club_id=c.id and mine.user_id=auth.uid()),c.enabled
 from public.fan_clubs c join public.profiles p on p.id=c.creator_id
 where c.enabled=true and (c.visibility='public' or c.creator_id=auth.uid() or public.is_tikora_fan_club_member(c.id))
 order by c.created_at desc;
$;
revoke all on function public.get_tikora_fan_club_directory() from public,anon;
grant execute on function public.get_tikora_fan_club_directory() to authenticated;

create table if not exists public.fan_club_membership_requests(
 id uuid primary key default gen_random_uuid(),
 fan_club_id uuid not null references public.fan_clubs(id) on delete cascade,
 user_id uuid not null references public.profiles(id) on delete cascade,
 status text not null default 'pending' check(status in ('pending','approved','rejected','cancelled')),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique(fan_club_id,user_id)
);
create index if not exists fan_club_membership_requests_status_idx on public.fan_club_membership_requests(fan_club_id,status,created_at desc);
alter table public.fan_club_membership_requests enable row level security;
revoke all on public.fan_club_membership_requests from public,anon,authenticated;
grant select on public.fan_club_membership_requests to authenticated;
create policy fan_club_membership_requests_participant_read on public.fan_club_membership_requests for select to authenticated
 using(user_id=(select auth.uid()) or exists(select 1 from public.fan_clubs c where c.id=fan_club_id and c.creator_id=(select auth.uid())));

create table if not exists public.fan_club_events(
 id uuid primary key default gen_random_uuid(),
 fan_club_id uuid not null references public.fan_clubs(id) on delete cascade,
 created_by uuid not null references public.profiles(id) on delete cascade,
 title text not null check(char_length(trim(title)) between 1 and 140),
 description text not null default '' check(char_length(description)<=3000),
 starts_at timestamptz not null,
 ends_at timestamptz,
 event_type text not null default 'community' check(event_type in ('community','competition','live','battle')),
 created_at timestamptz not null default now(),
 check(ends_at is null or ends_at>starts_at)
);
create index if not exists fan_club_events_schedule_idx on public.fan_club_events(fan_club_id,starts_at);
alter table public.fan_club_events enable row level security;
revoke all on public.fan_club_events from public,anon,authenticated;
grant select,insert,update,delete on public.fan_club_events to authenticated;
create policy fan_club_events_read_member on public.fan_club_events for select to authenticated
 using(exists(select 1 from public.fan_club_memberships m where m.fan_club_id=fan_club_events.fan_club_id and m.user_id=(select auth.uid()))
   or exists(select 1 from public.fan_clubs c where c.id=fan_club_events.fan_club_id and c.creator_id=(select auth.uid())));
create policy fan_club_events_owner_write on public.fan_club_events for all to authenticated
 using(exists(select 1 from public.fan_clubs c where c.id=fan_club_id and c.creator_id=(select auth.uid())))
 with check(exists(select 1 from public.fan_clubs c where c.id=fan_club_id and c.creator_id=(select auth.uid())));

create or replace function public.request_tikora_fan_club_membership(p_fan_club_id uuid)
returns text language plpgsql security definer set search_path='' set row_security=off as $$
declare v_user uuid:=auth.uid(); v_creator uuid; v_visibility text;
begin
 if v_user is null then raise exception 'Sign in to join a Fan Club'; end if;
 select creator_id,visibility into v_creator,v_visibility from public.fan_clubs where id=p_fan_club_id and enabled=true;
 if not found or v_creator=v_user or public.is_tikora_user_blocked(v_creator) then raise exception 'This Fan Club is unavailable'; end if;
 if exists(select 1 from public.fan_club_memberships where fan_club_id=p_fan_club_id and user_id=v_user) then return 'member'; end if;
 if v_visibility='public' then
   insert into public.fan_club_memberships(fan_club_id,user_id) values(p_fan_club_id,v_user) on conflict do nothing;
   insert into public.user_notifications(user_id,notification_type,title,body,reference_id)
   values(v_creator,'fan_club_member','New Fan Club member','Someone joined your Fan Club.',p_fan_club_id);
   return 'member';
 end if;
 insert into public.fan_club_membership_requests(fan_club_id,user_id,status,updated_at)
 values(p_fan_club_id,v_user,'pending',now())
 on conflict(fan_club_id,user_id) do update set status='pending',updated_at=now()
 where public.fan_club_membership_requests.status in ('rejected','cancelled');
 return 'requested';
end $$;
revoke all on function public.request_tikora_fan_club_membership(uuid) from public,anon;
grant execute on function public.request_tikora_fan_club_membership(uuid) to authenticated;

create or replace function public.respond_tikora_fan_club_membership(p_request_id uuid,p_accept boolean)
returns boolean language plpgsql security definer set search_path='' set row_security=off as $$
declare v_req public.fan_club_membership_requests%rowtype; v_creator uuid;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 select r.* into v_req from public.fan_club_membership_requests r
 join public.fan_clubs c on c.id=r.fan_club_id
 where r.id=p_request_id and c.creator_id=auth.uid() and r.status='pending' for update of r;
 if not found then raise exception 'Membership request not found or already handled'; end if;
 update public.fan_club_membership_requests set status=case when p_accept then 'approved' else 'rejected' end,updated_at=now() where id=p_request_id;
 if p_accept then
  insert into public.fan_club_memberships(fan_club_id,user_id) values(v_req.fan_club_id,v_req.user_id) on conflict do nothing;
 end if;
 insert into public.user_notifications(user_id,notification_type,title,body,reference_id)
 values(v_req.user_id,'fan_club_membership',case when p_accept then 'Fan Club request approved' else 'Fan Club request declined' end,
 case when p_accept then 'Your request to join the Fan Club was approved.' else 'Your request to join the Fan Club was declined.' end,v_req.fan_club_id);
 return true;
end $$;
revoke all on function public.respond_tikora_fan_club_membership(uuid,boolean) from public,anon;
grant execute on function public.respond_tikora_fan_club_membership(uuid,boolean) to authenticated;

commit;
