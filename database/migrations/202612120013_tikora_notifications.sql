-- TIKORA in-app notifications for social activity, messaging and LIVE events.

create table if not exists public.notification_preferences (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  follow_notifications boolean not null default true,
  like_notifications boolean not null default true,
  comment_notifications boolean not null default true,
  message_notifications boolean not null default true,
  live_notifications boolean not null default true,
  cohost_notifications boolean not null default true,
  updated_at timestamptz not null default now()
);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_user_id uuid not null references public.profiles(id) on delete cascade,
  actor_user_id uuid references public.profiles(id) on delete set null,
  notification_type text not null check (notification_type in (
    'follow','like','comment','message','live_started','live_cohost_invite'
  )),
  entity_type text check (entity_type in ('profile','post','comment','conversation','live_session')),
  entity_id uuid,
  payload jsonb not null default '{}'::jsonb,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists notifications_recipient_created_idx
  on public.notifications (recipient_user_id, created_at desc);
create index if not exists notifications_unread_idx
  on public.notifications (recipient_user_id, created_at desc)
  where read_at is null;

alter table public.notification_preferences enable row level security;
alter table public.notifications enable row level security;

drop policy if exists "TIKORA users read own notification preferences" on public.notification_preferences;
create policy "TIKORA users read own notification preferences"
  on public.notification_preferences for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "TIKORA users create own notification preferences" on public.notification_preferences;
create policy "TIKORA users create own notification preferences"
  on public.notification_preferences for insert to authenticated
  with check (user_id = (select auth.uid()));

drop policy if exists "TIKORA users update own notification preferences" on public.notification_preferences;
create policy "TIKORA users update own notification preferences"
  on public.notification_preferences for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists "TIKORA recipients read own notifications" on public.notifications;
create policy "TIKORA recipients read own notifications"
  on public.notifications for select to authenticated
  using (recipient_user_id = (select auth.uid()));

drop policy if exists "TIKORA recipients mark own notifications read" on public.notifications;
create policy "TIKORA recipients mark own notifications read"
  on public.notifications for update to authenticated
  using (recipient_user_id = (select auth.uid()))
  with check (recipient_user_id = (select auth.uid()));

revoke all on public.notifications from anon, authenticated;
grant select on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;

revoke all on public.notification_preferences from anon, authenticated;
grant select, insert, update on public.notification_preferences to authenticated;

create or replace function private.tikora_enqueue_notification(
  p_recipient uuid,
  p_actor uuid,
  p_type text,
  p_entity_type text default null,
  p_entity_id uuid default null,
  p_payload jsonb default '{}'::jsonb
) returns void
language plpgsql security definer set search_path = ''
as $enqueue$
declare
  v_enabled boolean := true;
begin
  if p_recipient is null or p_actor is null or p_recipient = p_actor then return; end if;
  if not exists (
    select 1 from public.profiles p
    where p.id = p_recipient and p.account_status = 'active'
  ) then return; end if;
  if not exists (
    select 1 from public.profiles p
    where p.id = p_actor and p.account_status = 'active'
  ) then return; end if;
  if exists (
    select 1 from public.user_blocks b
    where (b.blocker_id = p_recipient and b.blocked_id = p_actor)
       or (b.blocker_id = p_actor and b.blocked_id = p_recipient)
  ) then return; end if;

  select case p_type
    when 'follow' then coalesce(pref.follow_notifications, true)
    when 'like' then coalesce(pref.like_notifications, true)
    when 'comment' then coalesce(pref.comment_notifications, true)
    when 'message' then coalesce(pref.message_notifications, true)
    when 'live_started' then coalesce(pref.live_notifications, true)
    when 'live_cohost_invite' then coalesce(pref.cohost_notifications, true)
    else false
  end into v_enabled
  from (select 1) seed
  left join public.notification_preferences pref on pref.user_id = p_recipient;

  if not coalesce(v_enabled, true) then return; end if;

  insert into public.notifications (
    recipient_user_id, actor_user_id, notification_type, entity_type, entity_id, payload
  ) values (
    p_recipient, p_actor, p_type, p_entity_type, p_entity_id, coalesce(p_payload, '{}'::jsonb)
  );
end;
$enqueue$;
revoke all on function private.tikora_enqueue_notification(uuid,uuid,text,text,uuid,jsonb) from public;

create or replace function private.tikora_notify_follow()
returns trigger language plpgsql security definer set search_path = ''
as $notify$
begin
  perform private.tikora_enqueue_notification(new.following_id, new.follower_id, 'follow', 'profile', new.follower_id);
  return new;
end;
$notify$;

create or replace function private.tikora_notify_like()
returns trigger language plpgsql security definer set search_path = ''
as $notify$
declare v_author uuid;
begin
  select author_id into v_author from public.posts where id = new.post_id;
  perform private.tikora_enqueue_notification(v_author, new.user_id, 'like', 'post', new.post_id);
  return new;
end;
$notify$;

create or replace function private.tikora_notify_comment()
returns trigger language plpgsql security definer set search_path = ''
as $notify$
declare v_author uuid;
begin
  if coalesce(new.moderation_status, 'visible') <> 'visible' then return new; end if;
  select author_id into v_author from public.posts where id = new.post_id;
  perform private.tikora_enqueue_notification(v_author, new.author_id, 'comment', 'post', new.post_id,
    jsonb_build_object('comment_id', new.id));
  return new;
end;
$notify$;

create or replace function private.tikora_notify_message()
returns trigger language plpgsql security definer set search_path = ''
as $notify$
begin
  perform private.tikora_enqueue_notification(new.recipient_id, new.sender_id, 'message', 'conversation', new.conversation_id);
  return new;
end;
$notify$;

create or replace function private.tikora_notify_cohost_invitation()
returns trigger language plpgsql security definer set search_path = ''
as $notify$
begin
  if new.status = 'pending' then
    perform private.tikora_enqueue_notification(new.invitee_user_id, new.inviter_user_id, 'live_cohost_invite', 'live_session', new.session_id);
  end if;
  return new;
end;
$notify$;

create or replace function private.tikora_notify_live_started()
returns trigger language plpgsql security definer set search_path = ''
as $notify$
declare follower record;
begin
  if new.status <> 'live' or new.visibility not in ('public','followers') then return new; end if;
  for follower in
    select f.follower_id from public.follows f where f.following_id = new.host_user_id
  loop
    perform private.tikora_enqueue_notification(follower.follower_id, new.host_user_id, 'live_started', 'live_session', new.id);
  end loop;
  return new;
end;
$notify$;

drop trigger if exists tikora_notify_follow_insert on public.follows;
create trigger tikora_notify_follow_insert after insert on public.follows
  for each row execute function private.tikora_notify_follow();

drop trigger if exists tikora_notify_like_insert on public.post_likes;
create trigger tikora_notify_like_insert after insert on public.post_likes
  for each row execute function private.tikora_notify_like();

drop trigger if exists tikora_notify_comment_insert on public.post_comments;
create trigger tikora_notify_comment_insert after insert on public.post_comments
  for each row execute function private.tikora_notify_comment();

drop trigger if exists tikora_notify_message_insert on public.direct_messages;
create trigger tikora_notify_message_insert after insert on public.direct_messages
  for each row execute function private.tikora_notify_message();

drop trigger if exists tikora_notify_cohost_invitation_insert on public.live_cohost_invitations;
create trigger tikora_notify_cohost_invitation_insert after insert on public.live_cohost_invitations
  for each row execute function private.tikora_notify_cohost_invitation();

drop trigger if exists tikora_notify_live_started_insert on public.live_sessions;
create trigger tikora_notify_live_started_insert after insert on public.live_sessions
  for each row execute function private.tikora_notify_live_started();

do $tikora_realtime$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    begin
      alter publication supabase_realtime add table public.notifications;
    exception when duplicate_object then
      null;
    end;
  end if;
end;
$tikora_realtime$;
