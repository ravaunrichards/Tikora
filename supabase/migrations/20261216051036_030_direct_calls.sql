begin;

-- One-to-one calls use their own LiveKit rooms and never reuse public LIVE rooms.
create table if not exists public.tikora_calls (
  id uuid primary key default gen_random_uuid(),
  caller_id uuid not null references public.profiles(id) on delete cascade,
  callee_id uuid not null references public.profiles(id) on delete cascade,
  call_type text not null check (call_type in ('audio', 'video')),
  status text not null default 'ringing'
    check (status in ('ringing', 'accepted', 'declined', 'ended', 'missed')),
  room_name text not null unique
    default ('tikora-call-' || replace(gen_random_uuid()::text, '-', '')),
  created_at timestamptz not null default now(),
  answered_at timestamptz,
  ended_at timestamptz,
  constraint tikora_calls_not_self check (caller_id <> callee_id)
);

create index if not exists tikora_calls_caller_recent_idx
  on public.tikora_calls (caller_id, created_at desc);
create index if not exists tikora_calls_callee_recent_idx
  on public.tikora_calls (callee_id, created_at desc);
create index if not exists tikora_calls_active_idx
  on public.tikora_calls (status, created_at desc)
  where status in ('ringing', 'accepted');

alter table public.tikora_calls enable row level security;
revoke all on table public.tikora_calls from anon, authenticated;
grant select on table public.tikora_calls to authenticated;
grant insert (caller_id, callee_id, call_type, status)
  on public.tikora_calls to authenticated;
grant update (status, answered_at, ended_at)
  on public.tikora_calls to authenticated;

drop policy if exists "call participants can read their calls" on public.tikora_calls;
create policy "call participants can read their calls"
  on public.tikora_calls for select to authenticated
  using ((select auth.uid()) in (caller_id, callee_id));

drop policy if exists "users can start calls as themselves" on public.tikora_calls;
create policy "users can start calls as themselves"
  on public.tikora_calls for insert to authenticated
  with check (
    (select auth.uid()) = caller_id
    and caller_id <> callee_id
    and status in ('ringing', 'missed')
    and exists (select 1 from public.profiles p where p.id = callee_id)
  );

drop policy if exists "call participants can update allowed call states" on public.tikora_calls;
create policy "call participants can update allowed call states"
  on public.tikora_calls for update to authenticated
  using (
    (select auth.uid()) = callee_id and status in ('ringing', 'accepted')
    or (select auth.uid()) = caller_id and status in ('ringing', 'accepted')
  )
  with check (
    ((select auth.uid()) = callee_id and status in ('accepted', 'declined', 'ended'))
    or ((select auth.uid()) = caller_id and status = 'ended')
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

create or replace function public.respond_tikora_call(
  p_call_id uuid,
  p_action text
)
returns text
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_status text;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_action not in ('accept', 'decline') then
    raise exception 'Choose accept or decline';
  end if;

  update public.tikora_calls
  set status = case when p_action = 'accept' then 'accepted' else 'declined' end,
      answered_at = case when p_action = 'accept' then now() else answered_at end,
      ended_at = case when p_action = 'decline' then now() else ended_at end
  where id = p_call_id
    and callee_id = auth.uid()
    and status = 'ringing'
  returning status into v_status;

  if v_status is null then raise exception 'This call is no longer ringing'; end if;
  return v_status;
end;
$$;

create or replace function public.end_tikora_call(p_call_id uuid)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_updated_id uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;

  update public.tikora_calls
  set status = 'ended', ended_at = now()
  where id = p_call_id
    and auth.uid() in (caller_id, callee_id)
    and status in ('ringing', 'accepted')
  returning id into v_updated_id;

  return v_updated_id is not null;
end;
$$;

revoke all on function public.start_tikora_call(uuid, text) from public, anon;
revoke all on function public.respond_tikora_call(uuid, text) from public, anon;
revoke all on function public.end_tikora_call(uuid) from public, anon;
grant execute on function public.start_tikora_call(uuid, text) to authenticated;
grant execute on function public.respond_tikora_call(uuid, text) to authenticated;
grant execute on function public.end_tikora_call(uuid) to authenticated;

-- Enforce per-conversation Mute calls even when the callee is not online.
-- This narrowly scoped trigger only reads the callee's private preference.
create or replace function public.apply_tikora_muted_call_preference()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (
    select 1 from public.tikora_inbox_preferences
    where user_id = new.callee_id
      and peer_id = new.caller_id
      and muted_calls = true
  ) then
    new.status := 'missed';
    new.ended_at := now();
  end if;
  return new;
end;
$$;

revoke all on function public.apply_tikora_muted_call_preference() from public, anon, authenticated;
drop trigger if exists tikora_apply_muted_call_preference on public.tikora_calls;
create trigger tikora_apply_muted_call_preference
  before insert on public.tikora_calls
  for each row execute function public.apply_tikora_muted_call_preference();

-- Calls are visible only to their two participants under the RLS policy above.
do $calls_realtime$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'tikora_calls'
  ) then
    alter publication supabase_realtime add table public.tikora_calls;
  end if;
end;
$calls_realtime$;

commit;
