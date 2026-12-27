begin;

create table if not exists public.tikora_group_calls (
  id uuid primary key default gen_random_uuid(),
  host_id uuid not null references public.profiles(id) on delete cascade,
  room_name text not null unique
    default ('tikora-group-call-' || replace(gen_random_uuid()::text, '-', '')),
  call_type text not null check (call_type in ('audio', 'video')),
  status text not null default 'ringing'
    check (status in ('ringing', 'active', 'ended')),
  title text check (title is null or char_length(title) <= 80),
  max_participants smallint not null default 8
    check (max_participants between 2 and 8),
  created_at timestamptz not null default now(),
  started_at timestamptz,
  ended_at timestamptz,
  ended_by uuid references public.profiles(id) on delete set null
);

create index if not exists tikora_group_calls_host_recent_idx
  on public.tikora_group_calls(host_id, created_at desc);
create index if not exists tikora_group_calls_active_idx
  on public.tikora_group_calls(status, created_at desc)
  where status in ('ringing', 'active');

create table if not exists public.tikora_group_call_participants (
  id uuid primary key default gen_random_uuid(),
  call_id uuid not null references public.tikora_group_calls(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  invited_by uuid references public.profiles(id) on delete set null,
  participant_role text not null default 'participant'
    check (participant_role in ('host', 'participant')),
  status text not null default 'invited'
    check (status in ('invited', 'accepted', 'declined', 'left')),
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  response_message text check (response_message is null or char_length(response_message) <= 240),
  joined_at timestamptz,
  left_at timestamptz,
  constraint tikora_group_call_participants_call_user_unique unique (call_id, user_id)
);

create index if not exists tikora_group_call_participants_user_recent_idx
  on public.tikora_group_call_participants(user_id, created_at desc);
create index if not exists tikora_group_call_participants_call_status_idx
  on public.tikora_group_call_participants(call_id, status);

alter table public.tikora_group_calls enable row level security;
alter table public.tikora_group_call_participants enable row level security;

revoke all on table public.tikora_group_calls from public, anon, authenticated;
revoke all on table public.tikora_group_call_participants from public, anon, authenticated;
grant select on table public.tikora_group_calls to authenticated;
grant select on table public.tikora_group_call_participants to authenticated;

create or replace function public.can_read_tikora_group_call(p_call_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
set row_security = off
as $can_read_tikora_group_call$
  select auth.uid() is not null and exists (
    select 1
    from public.tikora_group_call_participants p
    where p.call_id = p_call_id
      and p.user_id = auth.uid()
  );
$can_read_tikora_group_call$;

revoke all on function public.can_read_tikora_group_call(uuid) from public, anon;
grant execute on function public.can_read_tikora_group_call(uuid) to authenticated;

drop policy if exists tikora_group_calls_participant_read on public.tikora_group_calls;
create policy tikora_group_calls_participant_read
  on public.tikora_group_calls for select to authenticated
  using (public.can_read_tikora_group_call(id));

drop policy if exists tikora_group_call_participants_member_read on public.tikora_group_call_participants;
create policy tikora_group_call_participants_member_read
  on public.tikora_group_call_participants for select to authenticated
  using (public.can_read_tikora_group_call(call_id));

create or replace function public.start_tikora_group_call(
  p_invited_user_ids uuid[],
  p_call_type text default 'audio',
  p_title text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
set row_security = off
as $start_tikora_group_call$
declare
  v_host_id uuid := auth.uid();
  v_invitees uuid[];
  v_call_id uuid;
  v_lock_id bigint;
  v_user_id uuid;
begin
  if v_host_id is null then
    raise exception 'Sign in to start a group call';
  end if;
  if p_call_type is null or p_call_type not in ('audio', 'video') then
    raise exception 'Choose an audio or video call';
  end if;
  if p_title is not null and char_length(btrim(p_title)) > 80 then
    raise exception 'Group call names must be 80 characters or fewer';
  end if;
  if p_invited_user_ids is null then
    raise exception 'Choose at least one person to invite';
  end if;

  select array_agg(distinct invitee_id order by invitee_id)
  into v_invitees
  from unnest(p_invited_user_ids) as requested(invitee_id)
  where invitee_id is not null;

  if coalesce(cardinality(v_invitees), 0) < 1 or cardinality(v_invitees) > 7 then
    raise exception 'Choose between one and seven people for a group call';
  end if;
  if v_host_id = any(v_invitees) then
    raise exception 'You are already the host of this group call';
  end if;
  if exists (
    select 1 from unnest(v_invitees) as requested(invitee_id)
    where not exists (select 1 from public.profiles p where p.id = requested.invitee_id)
  ) then
    raise exception 'One or more invited Tikora accounts could not be found';
  end if;

  -- Acquire a stable, globally ordered user lock so competing one-to-one and
  -- group-call starts cannot make the same user busy twice.
  for v_lock_id in
    select distinct pg_catalog.hashtextextended(user_id::text, 0)
    from unnest(array_prepend(v_host_id, v_invitees)) as members(user_id)
    order by 1
  loop
    perform pg_catalog.pg_advisory_xact_lock(v_lock_id);
  end loop;

  for v_user_id in select unnest(v_invitees)
  loop
    if public.is_tikora_user_blocked(v_user_id) then
      raise exception 'A selected Tikora account is not available';
    end if;
  end loop;

  if exists (
    select 1
    from public.tikora_calls c
    where c.status in ('ringing', 'accepted')
      and (c.caller_id = any(array_prepend(v_host_id, v_invitees))
        or c.callee_id = any(array_prepend(v_host_id, v_invitees)))
  ) or exists (
    select 1
    from public.tikora_group_call_participants p
    join public.tikora_group_calls g on g.id = p.call_id
    where p.user_id = any(array_prepend(v_host_id, v_invitees))
      and p.status in ('invited', 'accepted')
      and g.status in ('ringing', 'active')
  ) then
    raise exception 'You or one of the selected people is already on another call';
  end if;

  insert into public.tikora_group_calls(host_id, call_type, title, status)
  values (v_host_id, p_call_type, nullif(btrim(coalesce(p_title, '')), ''), 'ringing')
  returning id into v_call_id;

  insert into public.tikora_group_call_participants(
    call_id, user_id, invited_by, participant_role, status, responded_at, joined_at
  )
  values (v_call_id, v_host_id, v_host_id, 'host', 'accepted', now(), now());

  insert into public.tikora_group_call_participants(
    call_id, user_id, invited_by, participant_role, status
  )
  select v_call_id, invitee_id, v_host_id, 'participant', 'invited'
  from unnest(v_invitees) as invitees(invitee_id);

  return v_call_id;
end;
$start_tikora_group_call$;

revoke all on function public.start_tikora_group_call(uuid[], text, text) from public, anon;
grant execute on function public.start_tikora_group_call(uuid[], text, text) to authenticated;

create or replace function public.invite_tikora_group_call_participants(
  p_call_id uuid,
  p_invited_user_ids uuid[]
)
returns integer
language plpgsql
security definer
set search_path = ''
set row_security = off
as $invite_tikora_group_call_participants$
declare
  v_host_id uuid := auth.uid();
  v_call public.tikora_group_calls%rowtype;
  v_invitees uuid[];
  v_lock_id bigint;
  v_user_id uuid;
  v_active_count integer;
  v_new_count integer;
begin
  if v_host_id is null then
    raise exception 'Sign in to invite group-call participants';
  end if;
  select * into v_call
  from public.tikora_group_calls
  where id = p_call_id and host_id = v_host_id
  for update;
  if not found or v_call.status <> 'active' then
    raise exception 'Only the host can add people to an active group call';
  end if;
  if p_invited_user_ids is null then
    raise exception 'Choose at least one person to invite';
  end if;

  select array_agg(distinct invitee_id order by invitee_id)
  into v_invitees
  from unnest(p_invited_user_ids) as requested(invitee_id)
  where invitee_id is not null;

  if coalesce(cardinality(v_invitees), 0) < 1 or cardinality(v_invitees) > 7 then
    raise exception 'Choose between one and seven people to invite';
  end if;
  if v_host_id = any(v_invitees) then
    raise exception 'The host is already in this call';
  end if;
  if exists (
    select 1 from unnest(v_invitees) as requested(invitee_id)
    where not exists (select 1 from public.profiles p where p.id = requested.invitee_id)
  ) then
    raise exception 'One or more invited Tikora accounts could not be found';
  end if;

  for v_lock_id in
    select distinct pg_catalog.hashtextextended(user_id::text, 0)
    from unnest(array_prepend(v_host_id, v_invitees)) as members(user_id)
    order by 1
  loop
    perform pg_catalog.pg_advisory_xact_lock(v_lock_id);
  end loop;

  for v_user_id in select unnest(v_invitees)
  loop
    if public.is_tikora_user_blocked(v_user_id) then
      raise exception 'A selected Tikora account is not available';
    end if;
  end loop;

  if exists (
    select 1
    from public.tikora_calls c
    where c.status in ('ringing', 'accepted')
      and (c.caller_id = any(v_invitees) or c.callee_id = any(v_invitees))
  ) or exists (
    select 1
    from public.tikora_group_call_participants p
    join public.tikora_group_calls g on g.id = p.call_id
    where p.user_id = any(v_invitees)
      and p.status in ('invited', 'accepted')
      and g.status in ('ringing', 'active')
      and g.id <> p_call_id
  ) then
    raise exception 'One of the selected people is already on another call';
  end if;

  select count(*) into v_active_count
  from public.tikora_group_call_participants
  where call_id = p_call_id and status in ('invited', 'accepted');

  select count(*) into v_new_count
  from unnest(v_invitees) as requested(invitee_id)
  where not exists (
    select 1 from public.tikora_group_call_participants p
    where p.call_id = p_call_id
      and p.user_id = requested.invitee_id
      and p.status in ('invited', 'accepted')
  );

  if v_active_count + v_new_count > v_call.max_participants then
    raise exception 'This group call has reached its participant limit';
  end if;

  insert into public.tikora_group_call_participants(
    call_id, user_id, invited_by, participant_role, status, created_at,
    responded_at, joined_at, left_at
  )
  select p_call_id, invitee_id, v_host_id, 'participant', 'invited', now(),
    null, null, null
  from unnest(v_invitees) as invitees(invitee_id)
  on conflict (call_id, user_id) do update
    set invited_by = excluded.invited_by,
        status = 'invited',
        created_at = now(),
        responded_at = null,
        joined_at = null,
        left_at = null
    where tikora_group_call_participants.status in ('declined', 'left');

  get diagnostics v_new_count = row_count;
  return v_new_count;
end;
$invite_tikora_group_call_participants$;

revoke all on function public.invite_tikora_group_call_participants(uuid, uuid[]) from public, anon;
grant execute on function public.invite_tikora_group_call_participants(uuid, uuid[]) to authenticated;

create or replace function public.respond_tikora_group_call(
  p_call_id uuid,
  p_action text,
  p_decline_message text default null
)
returns text
language plpgsql
security definer
set search_path = ''
set row_security = off
as $respond_tikora_group_call$
declare
  v_user_id uuid := auth.uid();
  v_role text;
  v_status text;
  v_call_status text;
  v_host_id uuid;
  v_message text := nullif(btrim(coalesce(p_decline_message, '')), '');
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;
  if p_action is null or p_action not in ('accept', 'decline', 'leave') then
    raise exception 'Choose accept, decline or leave';
  end if;
  if p_action <> 'decline' and v_message is not null then
    raise exception 'A decline message is only allowed when declining';
  end if;
  if v_message is not null and char_length(v_message) > 240 then
    raise exception 'Decline message must be 240 characters or fewer';
  end if;

  select status, host_id into v_call_status, v_host_id
  from public.tikora_group_calls
  where id = p_call_id
  for update;
  if v_call_status is null or v_call_status not in ('ringing', 'active') then
    raise exception 'This group call has ended';
  end if;

  select participant_role, status into v_role, v_status
  from public.tikora_group_call_participants
  where call_id = p_call_id and user_id = v_user_id
  for update;
  if not found then
    raise exception 'You are not invited to this group call';
  end if;

  if p_action in ('accept', 'decline') and v_status <> 'invited' then
    raise exception 'This group call invitation is no longer pending';
  end if;
  if p_action = 'leave' and (v_status <> 'accepted' or v_role = 'host') then
    raise exception 'The host must end the group call; participants can leave after answering';
  end if;

  if p_action = 'accept' then
    if public.is_tikora_user_blocked(v_host_id) then
      raise exception 'This group call is no longer available';
    end if;
    update public.tikora_group_call_participants
    set status = 'accepted', responded_at = now(), joined_at = now(), response_message = null
    where call_id = p_call_id and user_id = v_user_id;
    update public.tikora_group_calls
    set status = 'active', started_at = coalesce(started_at, now())
    where id = p_call_id and status in ('ringing', 'active')
    returning status into v_call_status;
    return coalesce(v_call_status, 'active');
  elsif p_action = 'decline' then
    update public.tikora_group_call_participants
    set status = 'declined', responded_at = now(), left_at = now(), response_message = v_message
    where call_id = p_call_id and user_id = v_user_id;
    return 'declined';
  else
    update public.tikora_group_call_participants
    set status = 'left', left_at = now()
    where call_id = p_call_id and user_id = v_user_id;
    return 'left';
  end if;
end;
$respond_tikora_group_call$;

revoke all on function public.respond_tikora_group_call(uuid, text, text) from public, anon;
grant execute on function public.respond_tikora_group_call(uuid, text, text) to authenticated;

create or replace function public.end_tikora_group_call(p_call_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
set row_security = off
as $end_tikora_group_call$
declare
  v_host_id uuid := auth.uid();
  v_updated_id uuid;
begin
  if v_host_id is null then
    raise exception 'Sign in to end a group call';
  end if;

  update public.tikora_group_calls
  set status = 'ended', ended_at = now(), ended_by = v_host_id
  where id = p_call_id
    and host_id = v_host_id
    and status in ('ringing', 'active')
  returning id into v_updated_id;

  if v_updated_id is null then
    return false;
  end if;

  update public.tikora_group_call_participants
  set status = case when status = 'accepted' then 'left' else 'declined' end,
      left_at = case when status = 'accepted' then now() else left_at end,
      responded_at = coalesce(responded_at, now())
  where call_id = p_call_id
    and status in ('invited', 'accepted');

  return true;
end;
$end_tikora_group_call$;

revoke all on function public.end_tikora_group_call(uuid) from public, anon;
grant execute on function public.end_tikora_group_call(uuid) to authenticated;

-- Invitations are private Activity Center items; the RLS and token endpoint
-- determine whether the recipient can see or join the corresponding media room.
create or replace function public.create_tikora_group_call_invitation_notification()
returns trigger
language plpgsql
security definer
set search_path = ''
set row_security = off
as $create_tikora_group_call_invitation_notification$
declare
  v_actor_name text;
  v_call_type text;
begin
  if tg_op = 'INSERT' and new.status = 'invited' then
    select p.display_name into v_actor_name
    from public.profiles p
    where p.id = new.invited_by;

    select c.call_type into v_call_type
    from public.tikora_group_calls c
    where c.id = new.call_id;

    insert into public.user_notifications(user_id, notification_type, title, body, reference_id)
    values (
      new.user_id,
      'incoming_group_call',
      'Group call invitation',
      coalesce(v_actor_name, 'A Tikora user') || ' invited you to a ' ||
        case when v_call_type = 'video' then 'video' else 'voice' end || ' group call.',
      new.call_id
    );
  elsif tg_op = 'UPDATE' and old.status = 'invited' and new.status = 'declined' and new.invited_by is not null then
    select p.display_name into v_actor_name
    from public.profiles p
    where p.id = new.user_id;

    insert into public.user_notifications(user_id, notification_type, title, body, reference_id)
    values (
      new.invited_by,
      'group_call_declined',
      'Group call declined',
      coalesce(v_actor_name, 'A Tikora user') || ' declined the group call.'
        || case when nullif(btrim(coalesce(new.response_message, '')), '') is null
          then '' else ' “' || btrim(new.response_message) || '”' end,
      new.call_id
    );
  end if;
  return new;
end;
$create_tikora_group_call_invitation_notification$;

revoke all on function public.create_tikora_group_call_invitation_notification() from public, anon, authenticated;
drop trigger if exists tikora_group_call_invitation_notification on public.tikora_group_call_participants;
create trigger tikora_group_call_invitation_notification
  after insert or update of status on public.tikora_group_call_participants
  for each row execute function public.create_tikora_group_call_invitation_notification();

-- The existing one-to-one entry point must also see a participant's active or
-- pending group call when enforcing the one-active-call-per-account rule.
create or replace function public.start_tikora_call(
  p_callee_id uuid,
  p_call_type text default 'audio'
)
returns uuid
language plpgsql
security definer
set search_path = ''
set row_security = off
as $start_tikora_call_group_busy$
declare
  v_caller_id uuid := auth.uid();
  v_call_id uuid;
  v_caller_lock bigint;
  v_callee_lock bigint;
begin
  if v_caller_id is null then
    raise exception 'Sign in to place a call';
  end if;
  if p_callee_id is null or p_callee_id = v_caller_id then
    raise exception 'Choose another Tikora account to call';
  end if;
  if p_call_type is null or p_call_type not in ('audio', 'video') then
    raise exception 'Choose an audio or video call';
  end if;
  if not exists (select 1 from public.profiles where id = p_callee_id) then
    raise exception 'This Tikora account could not be found';
  end if;
  if public.is_tikora_user_blocked(p_callee_id) then
    raise exception 'This Tikora account is not available';
  end if;

  v_caller_lock := pg_catalog.hashtextextended(v_caller_id::text, 0);
  v_callee_lock := pg_catalog.hashtextextended(p_callee_id::text, 0);
  if v_caller_lock <= v_callee_lock then
    perform pg_catalog.pg_advisory_xact_lock(v_caller_lock);
    perform pg_catalog.pg_advisory_xact_lock(v_callee_lock);
  else
    perform pg_catalog.pg_advisory_xact_lock(v_callee_lock);
    perform pg_catalog.pg_advisory_xact_lock(v_caller_lock);
  end if;

  if exists (
    select 1 from public.tikora_calls
    where status in ('ringing', 'accepted')
      and (caller_id = v_caller_id or callee_id = v_caller_id)
  ) or exists (
    select 1
    from public.tikora_group_call_participants p
    join public.tikora_group_calls g on g.id = p.call_id
    where p.user_id = v_caller_id
      and p.status in ('invited', 'accepted')
      and g.status in ('ringing', 'active')
  ) then
    raise exception 'Finish your current call before starting another';
  end if;

  if exists (
    select 1 from public.tikora_calls
    where status in ('ringing', 'accepted')
      and (caller_id = p_callee_id or callee_id = p_callee_id)
  ) or exists (
    select 1
    from public.tikora_group_call_participants p
    join public.tikora_group_calls g on g.id = p.call_id
    where p.user_id = p_callee_id
      and p.status in ('invited', 'accepted')
      and g.status in ('ringing', 'active')
  ) then
    raise exception 'This user is already on another call';
  end if;

  insert into public.tikora_calls (caller_id, callee_id, call_type, status)
  values (v_caller_id, p_callee_id, p_call_type, 'ringing')
  returning id into v_call_id;
  return v_call_id;
end;
$start_tikora_call_group_busy$;

revoke all on function public.start_tikora_call(uuid, text) from public, anon;
grant execute on function public.start_tikora_call(uuid, text) to authenticated;

-- Keep the existing account-block operation authoritative for all call types.
-- Removing a blocked non-host participant leaves the room open for other members.
-- If the blocked account is the host, terminate that room because host transfer is
-- not supported by this group-call version.
create or replace function public.block_tikora_user(p_blocked_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
set row_security = off
as $block_tikora_user_group_calls$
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

  delete from public.follows
  where (follower_id = v_blocker_id and followed_id = p_blocked_id)
     or (follower_id = p_blocked_id and followed_id = v_blocker_id);

  update public.tikora_calls
  set status = 'ended', ended_at = now(), ended_by = v_blocker_id
  where status in ('ringing', 'accepted')
    and (
      (caller_id = v_blocker_id and callee_id = p_blocked_id)
      or (caller_id = p_blocked_id and callee_id = v_blocker_id)
    );

  with ended_group_calls as (
    update public.tikora_group_calls g
    set status = 'ended', ended_at = now(), ended_by = v_blocker_id
    where g.host_id = p_blocked_id
      and g.status in ('ringing', 'active')
      and exists (
        select 1
        from public.tikora_group_call_participants blocker
        where blocker.call_id = g.id
          and blocker.user_id = v_blocker_id
          and blocker.status in ('invited', 'accepted')
      )
    returning g.id
  )
  update public.tikora_group_call_participants participant
  set status = case when participant.status = 'accepted' then 'left' else 'declined' end,
      left_at = case when participant.status = 'accepted' then now() else participant.left_at end,
      responded_at = coalesce(participant.responded_at, now())
  where participant.call_id in (select id from ended_group_calls)
    and participant.status in ('invited', 'accepted');

  update public.tikora_group_call_participants target
  set status = 'left',
      left_at = now(),
      responded_at = coalesce(target.responded_at, now())
  from public.tikora_group_calls g
  where target.call_id = g.id
    and target.user_id = p_blocked_id
    and target.status in ('invited', 'accepted')
    and g.status in ('ringing', 'active')
    and g.host_id <> p_blocked_id
    and exists (
      select 1
      from public.tikora_group_call_participants blocker
      where blocker.call_id = g.id
        and blocker.user_id = v_blocker_id
        and blocker.status in ('invited', 'accepted')
    );

  return true;
end;
$block_tikora_user_group_calls$;

revoke all on function public.block_tikora_user(uuid) from public, anon;
grant execute on function public.block_tikora_user(uuid) to authenticated;

-- Realtime delivers invitation and call-state changes to active app sessions.
do $tikora_group_call_realtime$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'tikora_group_calls'
  ) then
    alter publication supabase_realtime add table public.tikora_group_calls;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'tikora_group_call_participants'
  ) then
    alter publication supabase_realtime add table public.tikora_group_call_participants;
  end if;
end;
$tikora_group_call_realtime$;

commit;
