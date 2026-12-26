begin;

create table if not exists public.tikora_calendars (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 100),
  description text not null default '',
  color text not null default '#8b7cf6',
  timezone_name text not null default 'UTC',
  sharing_mode text not null default 'private'
    check (sharing_mode in ('private', 'shared')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint tikora_calendars_owner_id_id_unique unique (owner_id, id)
);

create index if not exists tikora_calendars_owner_recent_idx
  on public.tikora_calendars(owner_id, created_at desc);

create table if not exists public.tikora_calendar_members (
  id uuid primary key default gen_random_uuid(),
  calendar_id uuid not null references public.tikora_calendars(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  invited_by uuid references public.profiles(id) on delete set null,
  member_role text not null default 'viewer'
    check (member_role in ('owner', 'editor', 'viewer')),
  status text not null default 'invited'
    check (status in ('invited', 'accepted', 'declined', 'removed')),
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  constraint tikora_calendar_members_calendar_user_unique unique (calendar_id, user_id)
);

create index if not exists tikora_calendar_members_user_recent_idx
  on public.tikora_calendar_members(user_id, status, created_at desc);
create index if not exists tikora_calendar_members_calendar_status_idx
  on public.tikora_calendar_members(calendar_id, status);

create table if not exists public.tikora_calendar_events (
  id uuid primary key default gen_random_uuid(),
  calendar_id uuid not null references public.tikora_calendars(id) on delete cascade,
  created_by uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 180),
  description text not null default '',
  location text not null default '',
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  timezone_name text not null default 'UTC',
  is_all_day boolean not null default false,
  visibility text not null default 'private'
    check (visibility in ('private', 'calendar_members')),
  category text not null default 'personal'
    check (category in ('personal', 'work', 'family', 'health', 'school', 'social', 'travel', 'other')),
  recurrence_frequency text
    check (recurrence_frequency is null or recurrence_frequency in ('daily', 'weekly', 'monthly', 'yearly')),
  recurrence_interval smallint not null default 1
    check (recurrence_interval between 1 and 12),
  recurrence_until date,
  reminder_minutes integer[] not null default array[10]
    check (
      cardinality(reminder_minutes) <= 5
      and 0 <= all(reminder_minutes)
      and 10080 >= all(reminder_minutes)
    ),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint tikora_calendar_events_valid_range check (ends_at > starts_at),
  constraint tikora_calendar_events_recurrence_until check (
    recurrence_frequency is not null or recurrence_until is null
  )
);

create index if not exists tikora_calendar_events_calendar_start_idx
  on public.tikora_calendar_events(calendar_id, starts_at);
create index if not exists tikora_calendar_events_creator_start_idx
  on public.tikora_calendar_events(created_by, starts_at);

alter table public.tikora_calendars enable row level security;
alter table public.tikora_calendar_members enable row level security;
alter table public.tikora_calendar_events enable row level security;

revoke all on table public.tikora_calendars from public, anon;
revoke all on table public.tikora_calendar_members from public, anon, authenticated;
revoke all on table public.tikora_calendar_events from public, anon;
grant select, insert, update, delete on table public.tikora_calendars to authenticated;
grant select on table public.tikora_calendar_members to authenticated;
grant select, insert, update, delete on table public.tikora_calendar_events to authenticated;

create or replace function public.can_read_tikora_calendar(p_calendar_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
set row_security = off
as $can_read_tikora_calendar$
  select auth.uid() is not null and exists (
    select 1 from public.tikora_calendars c
    where c.id = p_calendar_id and c.owner_id = auth.uid()
  ) or auth.uid() is not null and exists (
    select 1 from public.tikora_calendar_members m
    where m.calendar_id = p_calendar_id
      and m.user_id = auth.uid()
      and m.status in ('invited', 'accepted')
  );
$can_read_tikora_calendar$;

revoke all on function public.can_read_tikora_calendar(uuid) from public, anon;
grant execute on function public.can_read_tikora_calendar(uuid) to authenticated;

create or replace function public.can_manage_tikora_calendar(p_calendar_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
set row_security = off
as $can_manage_tikora_calendar$
  select auth.uid() is not null and (
    exists (
      select 1 from public.tikora_calendars c
      where c.id = p_calendar_id and c.owner_id = auth.uid()
    )
    or exists (
      select 1 from public.tikora_calendar_members m
      where m.calendar_id = p_calendar_id
        and m.user_id = auth.uid()
        and m.member_role = 'editor'
        and m.status = 'accepted'
    )
  );
$can_manage_tikora_calendar$;

revoke all on function public.can_manage_tikora_calendar(uuid) from public, anon;
grant execute on function public.can_manage_tikora_calendar(uuid) to authenticated;

create or replace function public.can_read_tikora_calendar_event(
  p_calendar_id uuid,
  p_created_by uuid,
  p_visibility text
)
returns boolean
language sql
stable
security definer
set search_path = ''
set row_security = off
as $can_read_tikora_calendar_event$
  select auth.uid() is not null and exists (
    select 1
    from public.tikora_calendars c
    where c.id = p_calendar_id
      and (
        c.owner_id = auth.uid()
        or exists (
          select 1
          from public.tikora_calendar_members m
          where m.calendar_id = c.id
            and m.user_id = auth.uid()
            and m.status = 'accepted'
            and (
              p_created_by = auth.uid()
              or p_visibility = 'calendar_members'
            )
        )
      )
  );
$can_read_tikora_calendar_event$;

revoke all on function public.can_read_tikora_calendar_event(uuid, uuid, text) from public, anon;
grant execute on function public.can_read_tikora_calendar_event(uuid, uuid, text) to authenticated;

drop policy if exists tikora_calendars_read_members on public.tikora_calendars;
create policy tikora_calendars_read_members
  on public.tikora_calendars for select to authenticated
  using (public.can_read_tikora_calendar(id));

drop policy if exists tikora_calendars_owner_insert on public.tikora_calendars;
create policy tikora_calendars_owner_insert
  on public.tikora_calendars for insert to authenticated
  with check (owner_id = (select auth.uid()));

drop policy if exists tikora_calendars_owner_update on public.tikora_calendars;
create policy tikora_calendars_owner_update
  on public.tikora_calendars for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

drop policy if exists tikora_calendars_owner_delete on public.tikora_calendars;
create policy tikora_calendars_owner_delete
  on public.tikora_calendars for delete to authenticated
  using (owner_id = (select auth.uid()));

drop policy if exists tikora_calendar_members_read_related on public.tikora_calendar_members;
create policy tikora_calendar_members_read_related
  on public.tikora_calendar_members for select to authenticated
  using (
    user_id = (select auth.uid())
    or public.can_read_tikora_calendar(calendar_id)
  );

drop policy if exists tikora_calendar_events_read_allowed on public.tikora_calendar_events;
create policy tikora_calendar_events_read_allowed
  on public.tikora_calendar_events for select to authenticated
  using (public.can_read_tikora_calendar_event(calendar_id, created_by, visibility));

drop policy if exists tikora_calendar_events_insert_manager on public.tikora_calendar_events;
create policy tikora_calendar_events_insert_manager
  on public.tikora_calendar_events for insert to authenticated
  with check (
    created_by = (select auth.uid())
    and public.can_manage_tikora_calendar(calendar_id)
  );

drop policy if exists tikora_calendar_events_update_creator_or_manager on public.tikora_calendar_events;
create policy tikora_calendar_events_update_creator_or_manager
  on public.tikora_calendar_events for update to authenticated
  using (
    created_by = (select auth.uid())
    or public.can_manage_tikora_calendar(calendar_id)
  )
  with check (
    created_by = (select auth.uid())
    or public.can_manage_tikora_calendar(calendar_id)
  );

drop policy if exists tikora_calendar_events_delete_creator_or_manager on public.tikora_calendar_events;
create policy tikora_calendar_events_delete_creator_or_manager
  on public.tikora_calendar_events for delete to authenticated
  using (
    created_by = (select auth.uid())
    or public.can_manage_tikora_calendar(calendar_id)
  );

create or replace function public.invite_tikora_calendar_member(
  p_calendar_id uuid,
  p_user_id uuid,
  p_member_role text default 'viewer'
)
returns uuid
language plpgsql
security definer
set search_path = ''
set row_security = off
as $invite_tikora_calendar_member$
declare
  v_owner_id uuid := auth.uid();
  v_invitation_id uuid;
begin
  if v_owner_id is null then
    raise exception 'Sign in to share a calendar';
  end if;
  if p_user_id is null or p_user_id = v_owner_id then
    raise exception 'Choose another Tikora account';
  end if;
  if p_member_role is null or p_member_role not in ('viewer', 'editor') then
    raise exception 'Choose viewer or editor access';
  end if;
  if not exists (
    select 1 from public.tikora_calendars c
    where c.id = p_calendar_id and c.owner_id = v_owner_id
  ) then
    raise exception 'Only the calendar owner can invite members';
  end if;
  if not exists (select 1 from public.profiles p where p.id = p_user_id) then
    raise exception 'This Tikora account could not be found';
  end if;
  if public.is_tikora_user_blocked(p_user_id) then
    raise exception 'This Tikora account is not available';
  end if;

  update public.tikora_calendars
  set sharing_mode = 'shared', updated_at = now()
  where id = p_calendar_id and owner_id = v_owner_id;

  insert into public.tikora_calendar_members(
    calendar_id, user_id, invited_by, member_role, status, created_at, responded_at
  )
  values (p_calendar_id, p_user_id, v_owner_id, p_member_role, 'invited', now(), null)
  on conflict (calendar_id, user_id) do update
    set invited_by = excluded.invited_by,
        member_role = excluded.member_role,
        status = 'invited',
        created_at = now(),
        responded_at = null
    where tikora_calendar_members.status in ('declined', 'removed')
  returning id into v_invitation_id;

  if v_invitation_id is null then
    raise exception 'This account is already invited or is a calendar member';
  end if;
  return v_invitation_id;
end;
$invite_tikora_calendar_member$;

revoke all on function public.invite_tikora_calendar_member(uuid, uuid, text) from public, anon;
grant execute on function public.invite_tikora_calendar_member(uuid, uuid, text) to authenticated;

create or replace function public.remove_tikora_calendar_member(
  p_calendar_id uuid,
  p_user_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = ''
set row_security = off
as $remove_tikora_calendar_member$
declare
  v_owner_id uuid := auth.uid();
  v_changed_id uuid;
begin
  if v_owner_id is null then
    raise exception 'Authentication required';
  end if;
  if p_user_id is null or p_user_id = v_owner_id then
    raise exception 'The calendar owner cannot be removed';
  end if;
  if not exists (
    select 1 from public.tikora_calendars c
    where c.id = p_calendar_id and c.owner_id = v_owner_id
  ) then
    raise exception 'Only the calendar owner can remove members';
  end if;

  update public.tikora_calendar_members
  set status = 'removed', responded_at = now()
  where calendar_id = p_calendar_id
    and user_id = p_user_id
    and status in ('invited', 'accepted')
  returning id into v_changed_id;

  return v_changed_id is not null;
end;
$remove_tikora_calendar_member$;

revoke all on function public.remove_tikora_calendar_member(uuid, uuid) from public, anon;
grant execute on function public.remove_tikora_calendar_member(uuid, uuid) to authenticated;

create or replace function public.respond_tikora_calendar_invitation(
  p_calendar_id uuid,
  p_action text
)
returns text
language plpgsql
security definer
set search_path = ''
set row_security = off
as $respond_tikora_calendar_invitation$
declare
  v_user_id uuid := auth.uid();
  v_invited_by uuid;
  v_status text;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;
  if p_action is null or p_action not in ('accept', 'decline') then
    raise exception 'Choose accept or decline';
  end if;

  select invited_by, status into v_invited_by, v_status
  from public.tikora_calendar_members
  where calendar_id = p_calendar_id and user_id = v_user_id
  for update;

  if not found or v_status <> 'invited' then
    raise exception 'This calendar invitation is no longer pending';
  end if;
  if p_action = 'accept' and public.is_tikora_user_blocked(v_invited_by) then
    raise exception 'This calendar invitation is no longer available';
  end if;

  update public.tikora_calendar_members
  set status = case when p_action = 'accept' then 'accepted' else 'declined' end,
      responded_at = now()
  where calendar_id = p_calendar_id and user_id = v_user_id;
  return case when p_action = 'accept' then 'accepted' else 'declined' end;
end;
$respond_tikora_calendar_invitation$;

revoke all on function public.respond_tikora_calendar_invitation(uuid, text) from public, anon;
grant execute on function public.respond_tikora_calendar_invitation(uuid, text) to authenticated;

create or replace function public.create_tikora_calendar_invitation_notification()
returns trigger
language plpgsql
security definer
set search_path = ''
set row_security = off
as $create_tikora_calendar_invitation_notification$
declare
  v_calendar_name text;
begin
  if new.status <> 'invited' then
    return new;
  end if;
  select c.name into v_calendar_name
  from public.tikora_calendars c where c.id = new.calendar_id;
  insert into public.user_notifications(user_id, notification_type, title, body, reference_id)
  values (
    new.user_id,
    'calendar_invitation',
    'Calendar invitation',
    'You were invited to ' || coalesce(v_calendar_name, 'a Tikora calendar') || '.',
    new.calendar_id
  );
  return new;
end;
$create_tikora_calendar_invitation_notification$;

revoke all on function public.create_tikora_calendar_invitation_notification() from public, anon, authenticated;
drop trigger if exists tikora_calendar_invitation_notification on public.tikora_calendar_members;
create trigger tikora_calendar_invitation_notification
  after insert or update of status on public.tikora_calendar_members
  for each row execute function public.create_tikora_calendar_invitation_notification();

do $tikora_calendar_realtime$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'tikora_calendars'
  ) then
    alter publication supabase_realtime add table public.tikora_calendars;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'tikora_calendar_members'
  ) then
    alter publication supabase_realtime add table public.tikora_calendar_members;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'tikora_calendar_events'
  ) then
    alter publication supabase_realtime add table public.tikora_calendar_events;
  end if;
end;
$tikora_calendar_realtime$;

commit;
