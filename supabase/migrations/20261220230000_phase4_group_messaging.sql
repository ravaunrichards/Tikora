-- Phase 4: persistent, permission-checked group conversations and notifications.
begin;

create table if not exists public.dm_group_conversations (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(btrim(title)) between 1 and 80),
  created_by uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.dm_group_conversation_members (
  conversation_id uuid not null references public.dm_group_conversations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'admin', 'member')),
  joined_at timestamptz not null default now(),
  left_at timestamptz,
  primary key (conversation_id, user_id)
);

create table if not exists public.dm_group_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.dm_group_conversations(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  body text not null default '',
  media_path text,
  created_at timestamptz not null default now(),
  constraint dm_group_messages_content_check
    check (char_length(body) <= 10000 and (char_length(btrim(body)) > 0 or media_path is not null))
);

create index if not exists dm_group_members_user_active_idx
  on public.dm_group_conversation_members(user_id, conversation_id)
  where left_at is null;
create index if not exists dm_group_messages_conversation_created_idx
  on public.dm_group_messages(conversation_id, created_at desc);
create index if not exists dm_group_conversations_updated_idx
  on public.dm_group_conversations(updated_at desc);

alter table public.dm_group_conversations enable row level security;
alter table public.dm_group_conversation_members enable row level security;
alter table public.dm_group_messages enable row level security;

revoke all on table public.dm_group_conversations from public, anon, authenticated;
revoke all on table public.dm_group_conversation_members from public, anon, authenticated;
revoke all on table public.dm_group_messages from public, anon, authenticated;
grant select on table public.dm_group_conversations to authenticated;
grant select on table public.dm_group_conversation_members to authenticated;
grant select, insert on table public.dm_group_messages to authenticated;

create or replace function private.is_tikora_group_member(p_conversation_id uuid, p_user_id uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = ''
set row_security = off
as $$
  select p_user_id is not null and exists (
    select 1 from public.dm_group_conversation_members m
    where m.conversation_id = p_conversation_id
      and m.user_id = p_user_id
      and m.left_at is null
  );
$$;
revoke all on function private.is_tikora_group_member(uuid, uuid) from public, anon, authenticated;
grant usage on schema private to authenticated;
grant execute on function private.is_tikora_group_member(uuid, uuid) to authenticated;

drop policy if exists tikora_group_conversations_member_read on public.dm_group_conversations;
create policy tikora_group_conversations_member_read
  on public.dm_group_conversations for select to authenticated
  using (private.is_tikora_group_member(id));

drop policy if exists tikora_group_members_peer_read on public.dm_group_conversation_members;
create policy tikora_group_members_peer_read
  on public.dm_group_conversation_members for select to authenticated
  using (private.is_tikora_group_member(conversation_id));

drop policy if exists tikora_group_messages_member_read on public.dm_group_messages;
create policy tikora_group_messages_member_read
  on public.dm_group_messages for select to authenticated
  using (
    private.is_tikora_group_member(conversation_id)
    and not public.is_tikora_user_blocked(sender_id)
  );

drop policy if exists tikora_group_messages_member_insert on public.dm_group_messages;
create policy tikora_group_messages_member_insert
  on public.dm_group_messages for insert to authenticated
  with check (
    sender_id = (select auth.uid())
    and private.is_tikora_group_member(conversation_id)
    and char_length(body) <= 10000
    and (char_length(btrim(body)) > 0 or media_path like ('group-messages/' || conversation_id::text || '/' || (select auth.uid())::text || '/%'))
  );

create or replace function public.create_tikora_group_conversation(
  p_title text,
  p_member_ids uuid[]
)
returns uuid
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_user_id uuid := auth.uid();
  v_conversation_id uuid;
  v_member_ids uuid[];
  v_member_count integer;
begin
  if v_user_id is null then
    raise exception 'Sign in to create a group conversation';
  end if;
  if not public.is_tikora_account_active(v_user_id) then
    raise exception 'This Tikora account is not active';
  end if;
  if p_title is null or char_length(btrim(p_title)) not between 1 and 80 then
    raise exception 'Group name must contain between 1 and 80 characters';
  end if;

  select array_agg(distinct member_id order by member_id)
  into v_member_ids
  from unnest(coalesce(p_member_ids, array[]::uuid[])) as members(member_id)
  where member_id is not null;

  if v_member_ids is null then
    v_member_ids := array[v_user_id];
  elsif not (v_user_id = any(v_member_ids)) then
    v_member_ids := array_append(v_member_ids, v_user_id);
  end if;

  v_member_count := cardinality(v_member_ids);
  if v_member_count < 2 or v_member_count > 100 then
    raise exception 'A group must contain between 2 and 100 active accounts';
  end if;

  if exists (
    select 1 from unnest(v_member_ids) as members(member_id)
    where not public.is_tikora_account_active(member_id)
       or (member_id <> v_user_id and public.is_tikora_user_blocked(member_id))
       or not exists (select 1 from public.profiles p where p.id = member_id)
  ) then
    raise exception 'One or more selected accounts are unavailable or blocked';
  end if;

  insert into public.dm_group_conversations(title, created_by)
  values (btrim(p_title), v_user_id)
  returning id into v_conversation_id;

  insert into public.dm_group_conversation_members(conversation_id, user_id, role)
  select v_conversation_id, member_id,
    case when member_id = v_user_id then 'owner' else 'member' end
  from unnest(v_member_ids) as members(member_id);

  return v_conversation_id;
end;
$$;
revoke all on function public.create_tikora_group_conversation(text, uuid[]) from public, anon;
grant execute on function public.create_tikora_group_conversation(text, uuid[]) to authenticated;

create or replace function private.notify_tikora_group_message()
returns trigger
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_sender_name text;
begin
  select coalesce(nullif(p.display_name, ''), p.username)
  into v_sender_name
  from public.profiles p where p.id = new.sender_id;

  insert into public.user_notifications(user_id, notification_type, title, body, reference_id)
  select m.user_id, 'group_message',
    'New group message',
    coalesce(v_sender_name, 'A member') || ' sent a message in your group.',
    new.conversation_id
  from public.dm_group_conversation_members m
  left join public.account_preferences ap on ap.user_id = m.user_id
  where m.conversation_id = new.conversation_id
    and m.left_at is null
    and m.user_id <> new.sender_id
    and coalesce(ap.push_notifications_enabled, true)
    and not public.is_tikora_user_blocked(m.user_id);

  update public.dm_group_conversations
  set updated_at = new.created_at
  where id = new.conversation_id;

  return new;
end;
$$;
revoke all on function private.notify_tikora_group_message() from public, anon, authenticated;

drop trigger if exists tikora_group_message_notification on public.dm_group_messages;
create trigger tikora_group_message_notification
  after insert on public.dm_group_messages
  for each row execute function private.notify_tikora_group_message();

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'dm_group_messages'
  ) then
    alter publication supabase_realtime add table public.dm_group_messages;
  end if;
end;
$$;

-- The notification centre subscribes to the authenticated user's own rows.
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'user_notifications'
  ) then
    alter publication supabase_realtime add table public.user_notifications;
  end if;
end;
$$;


-- Group voice-note objects are scoped to a conversation and uploader. Members can
-- create signed playback URLs only while they remain active group members.
drop policy if exists tikora_group_media_member_read on storage.objects;
create policy tikora_group_media_member_read
  on storage.objects for select to authenticated
  using (
    bucket_id = 'tikora-media'
    and (storage.foldername(name))[1] = 'group-messages'
    and private.is_tikora_group_member(((storage.foldername(name))[2])::uuid)
    and not public.is_tikora_user_blocked(((storage.foldername(name))[3])::uuid)
  );

drop policy if exists tikora_group_media_owner_insert on storage.objects;
create policy tikora_group_media_owner_insert
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'tikora-media'
    and (storage.foldername(name))[1] = 'group-messages'
    and private.is_tikora_group_member(((storage.foldername(name))[2])::uuid)
    and (storage.foldername(name))[3] = (select auth.uid())::text
  );

drop policy if exists tikora_group_media_owner_delete on storage.objects;
create policy tikora_group_media_owner_delete
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'tikora-media'
    and (storage.foldername(name))[1] = 'group-messages'
    and private.is_tikora_group_member(((storage.foldername(name))[2])::uuid)
    and (storage.foldername(name))[3] = (select auth.uid())::text
  );

commit;
