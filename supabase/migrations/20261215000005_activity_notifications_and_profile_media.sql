-- Notification events and private profile media access.
alter table tikora.profiles
  add column if not exists avatar_path text;

create policy "profile avatars are readable by the authenticated community"
on storage.objects for select to authenticated
using (
  bucket_id = 'tikora-media'
  and (storage.foldername(name))[1] = 'profiles'
  and exists (
    select 1 from tikora.profiles p
    where p.avatar_path = storage.objects.name
  )
);

create or replace function tikora.create_tikora_activity_notification()
returns trigger
language plpgsql
security definer
set search_path = tikora
set row_security = off
as $$
declare
  v_recipient uuid;
  v_actor uuid;
  v_title text;
  v_body text;
  v_type text;
  v_reference uuid;
  v_actor_name text;
begin
  if tg_table_name = 'follows' then
    v_recipient := new.followed_id;
    v_actor := new.follower_id;
    v_title := 'New follower';
    v_type := 'new_follower';
    v_reference := new.follower_id;
    select display_name into v_actor_name from tikora.profiles where id = v_actor;
    v_body := coalesce(v_actor_name, 'A creator') || ' started following you.';
  elsif tg_table_name = 'comments' then
    v_actor := new.author_id;
    v_reference := new.post_id;
    select author_id into v_recipient from tikora.posts where id = new.post_id;
    if v_recipient = v_actor then return new; end if;
    v_title := 'New comment';
    v_type := 'post_comment';
    select display_name into v_actor_name from tikora.profiles where id = v_actor;
    v_body := coalesce(v_actor_name, 'A creator') || ' commented on your moment.';
  elsif tg_table_name = 'live_invitations' then
    v_recipient := new.invited_user;
    v_actor := new.invited_by;
    v_reference := new.id;
    v_title := 'New co-host invitation';
    v_type := 'live_cohost_invitation';
    select display_name into v_actor_name from tikora.profiles where id = v_actor;
    v_body := coalesce(v_actor_name, 'A creator') || ' invited you to co-host a LIVE.';
  elsif tg_table_name = 'dm_messages' then
    v_recipient := new.recipient_id;
    v_actor := new.sender_id;
    v_reference := new.id;
    v_title := 'New message';
    v_type := 'direct_message';
    select display_name into v_actor_name from tikora.profiles where id = v_actor;
    v_body := coalesce(v_actor_name, 'A creator') || ' sent you a message.';
  elsif tg_table_name = 'gift_events' then
    v_recipient := new.recipient_id;
    v_actor := new.sender_id;
    v_reference := new.id;
    v_title := 'You received a LIVE gift';
    v_type := 'live_gift';
    select display_name into v_actor_name from tikora.profiles where id = v_actor;
    v_body := coalesce(v_actor_name, 'A viewer') || ' sent you a gift.';
  else
    return new;
  end if;

  if v_recipient is not null and v_actor is not null and v_recipient <> v_actor then
    insert into tikora.user_notifications(user_id, notification_type, title, body, reference_id)
    values (v_recipient, v_type, v_title, v_body, v_reference);
  end if;

  return new;
end;
$$;

drop trigger if exists tikora_notify_follow on tikora.follows;
create trigger tikora_notify_follow
after insert on tikora.follows
for each row execute function tikora.create_tikora_activity_notification();

drop trigger if exists tikora_notify_comment on tikora.comments;
create trigger tikora_notify_comment
after insert on tikora.comments
for each row execute function tikora.create_tikora_activity_notification();

drop trigger if exists tikora_notify_cohost_invite on tikora.live_invitations;
create trigger tikora_notify_cohost_invite
after insert on tikora.live_invitations
for each row execute function tikora.create_tikora_activity_notification();

drop trigger if exists tikora_notify_dm on tikora.dm_messages;
create trigger tikora_notify_dm
after insert on tikora.dm_messages
for each row execute function tikora.create_tikora_activity_notification();

drop trigger if exists tikora_notify_gift on tikora.gift_events;
create trigger tikora_notify_gift
after insert on tikora.gift_events
for each row execute function tikora.create_tikora_activity_notification();
