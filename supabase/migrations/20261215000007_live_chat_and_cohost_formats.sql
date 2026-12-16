-- Persist co-host format and room chat messages; enforce room host composition limits.

alter table tikora.live_rooms
  add column if not exists cohost_format text not null default 'Duo'
  check (cohost_format in ('Duo','Trio','Squad','Team 2v2'));

create table if not exists tikora.live_chat_messages (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references tikora.live_rooms(id) on delete cascade,
  user_id uuid not null references tikora.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 500),
  created_at timestamptz not null default now()
);

create index if not exists live_chat_messages_room_created_idx
  on tikora.live_chat_messages(room_id,created_at asc);

alter table tikora.live_chat_messages enable row level security;

create policy "LIVE chat is visible to room viewers"
on tikora.live_chat_messages for select
using (tikora.can_view_tikora_live_room(room_id));

create policy "authenticated viewers send LIVE chat as themselves"
on tikora.live_chat_messages for insert
with check (
  user_id = auth.uid()
  and tikora.can_view_tikora_live_room(room_id)
  and exists (select 1 from tikora.live_rooms r where r.id = room_id and r.status = 'live')
);

create or replace function tikora.send_tikora_cohost_invitation(
  p_room_id uuid,
  p_invited_user uuid,
  p_team text default 'a'
)
returns uuid
language plpgsql
security definer
set search_path = tikora
set row_security = off
as $$
declare
  v_host_id uuid;
  v_format text;
  v_max_hosts integer;
  v_current_hosts integer;
  v_pending_invites integer;
  v_invite_id uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_team not in ('a','b') then raise exception 'Invalid team'; end if;

  select host_id, cohost_format into v_host_id, v_format
  from tikora.live_rooms
  where id = p_room_id and status = 'live';

  if v_host_id is null or v_host_id <> auth.uid() then
    raise exception 'Only the live host can invite co-hosts';
  end if;
  if p_invited_user = auth.uid() then raise exception 'You cannot invite yourself'; end if;

  v_max_hosts := case v_format when 'Duo' then 2 when 'Trio' then 3 when 'Squad' then 4 when 'Team 2v2' then 4 else 4 end;

  select count(*) into v_current_hosts
  from tikora.live_participants
  where room_id = p_room_id;

  select count(*) into v_pending_invites
  from tikora.live_invitations
  where room_id = p_room_id and status = 'pending' and expires_at > now();

  if v_current_hosts + v_pending_invites >= v_max_hosts then
    raise exception 'This co-host arrangement is full';
  end if;

  insert into tikora.live_invitations(room_id,invited_by,invited_user,team)
  values (p_room_id,auth.uid(),p_invited_user,p_team)
  on conflict (room_id,invited_user) where status = 'pending'
  do update set invited_by = excluded.invited_by,
    team = excluded.team,
    created_at = now(),
    expires_at = now() + interval '10 minutes'
  returning id into v_invite_id;

  return v_invite_id;
end;
$$;

grant execute on function tikora.send_tikora_cohost_invitation(uuid,uuid,text) to authenticated;


-- Enable Supabase Realtime events for live chat, roster changes and battle scores.
do $$
declare
  v_table text;
begin
  foreach v_table in array array['live_chat_messages','live_participants','live_battles'] loop
    if not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = v_table
    ) then
      execute format('alter publication supabase_realtime add table tikora.%I', v_table);
    end if;
  end loop;
end;
$$;
