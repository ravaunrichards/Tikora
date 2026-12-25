-- GameWave room moderation, bans, member reports and audited host actions.
-- This is a forward-only module migration. Do not rewrite the 15 applied migrations.

create table if not exists public.gamewave_room_bans (
  id uuid primary key default extensions.gen_random_uuid(),
  room_id uuid not null references public.gamewave_rooms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  banned_by uuid not null references auth.users(id) on delete restrict,
  reason text not null default 'Banned by room host',
  created_at timestamptz not null default now(),
  expires_at timestamptz,
  revoked_at timestamptz,
  constraint gamewave_room_ban_reason_length check (char_length(reason) between 1 and 500),
  constraint gamewave_room_ban_expiry_check check (expires_at is null or expires_at > created_at)
);

create unique index if not exists gamewave_room_bans_active_unique
  on public.gamewave_room_bans(room_id, user_id)
  where revoked_at is null;
create index if not exists gamewave_room_bans_active_lookup
  on public.gamewave_room_bans(room_id, user_id, expires_at)
  where revoked_at is null;

create table if not exists public.gamewave_room_reports (
  id uuid primary key default extensions.gen_random_uuid(),
  room_id uuid not null references public.gamewave_rooms(id) on delete cascade,
  reporter_user_id uuid not null references auth.users(id) on delete cascade,
  reported_user_id uuid references auth.users(id) on delete set null,
  category text not null check (category in (
    'harassment', 'cheating', 'spam', 'disruptive_behavior', 'safety_concern', 'other'
  )),
  details text not null default '',
  status text not null default 'open' check (status in ('open', 'reviewing', 'resolved', 'dismissed')),
  created_at timestamptz not null default now(),
  resolved_by uuid references auth.users(id) on delete set null,
  resolved_at timestamptz,
  constraint gamewave_room_report_details_length check (char_length(details) <= 1000),
  constraint gamewave_room_report_not_self check (reported_user_id is null or reported_user_id <> reporter_user_id)
);

create index if not exists gamewave_room_reports_room_status_idx
  on public.gamewave_room_reports(room_id, status, created_at desc);
create index if not exists gamewave_room_reports_reporter_idx
  on public.gamewave_room_reports(reporter_user_id, created_at desc);

alter table public.gamewave_room_bans enable row level security;
alter table public.gamewave_room_reports enable row level security;

revoke all on table public.gamewave_room_bans from public, anon, authenticated;
revoke all on table public.gamewave_room_reports from public, anon, authenticated;
grant select, insert, update, delete on table public.gamewave_room_bans to service_role;
grant select, insert, update, delete on table public.gamewave_room_reports to service_role;

-- A revoked or expired ban stops blocking future joins. The database enforces
-- this check for both public-room joins and invite redemption, independent of UI.
create or replace function gamewave_private.gamewave_enforce_room_ban()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, auth, pg_temp
as $$
begin
  if new.role <> 'host' and exists (
    select 1
    from public.gamewave_room_bans b
    where b.room_id = new.room_id
      and b.user_id = new.user_id
      and b.revoked_at is null
      and (b.expires_at is null or b.expires_at > now())
  ) then
    raise exception 'room_member_banned' using errcode = '42501';
  end if;
  return new;
end;
$$;
revoke all on function gamewave_private.gamewave_enforce_room_ban() from public, anon, authenticated;

drop trigger if exists gamewave_room_member_ban_guard on public.gamewave_room_members;
create trigger gamewave_room_member_ban_guard
  before insert or update of room_id, user_id, role
  on public.gamewave_room_members
  for each row execute function gamewave_private.gamewave_enforce_room_ban();

create or replace function gamewave_private.gamewave_moderate_room_member(
  p_room_id uuid,
  p_target_user_id uuid,
  p_action text,
  p_reason text default null,
  p_duration_seconds integer default null
)
returns void
language plpgsql
security definer
set search_path = pg_catalog, gamewave_private, public, auth, pg_temp
as $$
declare
  v_actor uuid := auth.uid();
  v_host uuid;
  v_target_role text;
  v_reason text := coalesce(nullif(btrim(p_reason), ''), 'Room policy enforcement');
  v_expiry timestamptz;
begin
  if v_actor is null then raise exception 'authentication_required' using errcode = '28000'; end if;
  if p_action not in ('kick', 'ban', 'unban') then raise exception 'invalid_moderation_action'; end if;
  if p_target_user_id is null or p_target_user_id = v_actor then raise exception 'invalid_moderation_target'; end if;
  if char_length(v_reason) > 500 then raise exception 'moderation_reason_too_long'; end if;
  if p_action = 'ban' and p_duration_seconds is not null
     and (p_duration_seconds < 60 or p_duration_seconds > 7776000) then
    raise exception 'invalid_ban_duration';
  end if;

  select r.host_user_id into v_host
  from public.gamewave_rooms r
  where r.id = p_room_id and r.status in ('open', 'playing')
  for update;
  if not found then raise exception 'room_not_found_or_closed'; end if;
  if v_host <> v_actor
     or not exists (
       select 1 from public.gamewave_room_members m
       where m.room_id = p_room_id and m.user_id = v_actor and m.role = 'host'
     ) then
    raise exception 'host_permission_required' using errcode = '42501';
  end if;
  if p_target_user_id = v_host then raise exception 'cannot_moderate_room_host'; end if;

  if p_action = 'unban' then
    update public.gamewave_room_bans
       set revoked_at = now()
     where room_id = p_room_id and user_id = p_target_user_id and revoked_at is null;
    if not found then raise exception 'room_ban_not_found'; end if;
  else
    select m.role into v_target_role
    from public.gamewave_room_members m
    where m.room_id = p_room_id and m.user_id = p_target_user_id
    for update;
    if not found then raise exception 'target_not_room_member'; end if;
    if v_target_role = 'host' then raise exception 'cannot_moderate_room_host'; end if;

    if p_action = 'ban' then
      v_expiry := case when p_duration_seconds is null then null
                       else now() + make_interval(secs => p_duration_seconds) end;
      insert into public.gamewave_room_bans(room_id, user_id, banned_by, reason, created_at, expires_at, revoked_at)
      values(p_room_id, p_target_user_id, v_actor, v_reason, now(), v_expiry, null)
      on conflict (room_id, user_id) where revoked_at is null
      do update set banned_by = excluded.banned_by,
                    reason = excluded.reason,
                    created_at = excluded.created_at,
                    expires_at = excluded.expires_at,
                    revoked_at = null;
    end if;

    delete from public.gamewave_room_members
    where room_id = p_room_id and user_id = p_target_user_id;
  end if;

  insert into public.gamewave_audit_events(room_id, actor_user_id, event_type, details)
  values (
    p_room_id,
    v_actor,
    case p_action when 'kick' then 'room.member_kicked'
                  when 'ban' then 'room.member_banned'
                  else 'room.member_unbanned' end,
    jsonb_build_object(
      'target_user_id', p_target_user_id,
      'reason', v_reason,
      'duration_seconds', case when p_action = 'ban' then p_duration_seconds else null end
    )
  );
end;
$$;

create or replace function gamewave_private.gamewave_report_room_member(
  p_room_id uuid,
  p_reported_user_id uuid,
  p_category text,
  p_details text default ''
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, gamewave_private, public, auth, pg_temp
as $$
declare
  v_actor uuid := auth.uid();
  v_report_id uuid;
  v_details text := coalesce(p_details, '');
  v_report_count integer;
begin
  if v_actor is null then raise exception 'authentication_required' using errcode = '28000'; end if;
  if p_category not in ('harassment', 'cheating', 'spam', 'disruptive_behavior', 'safety_concern', 'other') then
    raise exception 'invalid_report_category';
  end if;
  if char_length(v_details) > 1000 then raise exception 'report_details_too_long'; end if;
  if p_reported_user_id is not null and p_reported_user_id = v_actor then raise exception 'cannot_report_self'; end if;
  if not exists (
    select 1 from public.gamewave_room_members m
    where m.room_id = p_room_id and m.user_id = v_actor
  ) then raise exception 'room_membership_required' using errcode = '42501'; end if;
  if p_reported_user_id is not null and not exists (
    select 1 from public.gamewave_room_members m
    where m.room_id = p_room_id and m.user_id = p_reported_user_id
  ) then raise exception 'reported_user_not_room_member'; end if;

  select count(*) into v_report_count
  from public.gamewave_room_reports r
  where r.reporter_user_id = v_actor and r.created_at > now() - interval '1 hour';
  if v_report_count >= 5 then raise exception 'report_rate_limited'; end if;

  insert into public.gamewave_room_reports(room_id, reporter_user_id, reported_user_id, category, details)
  values(p_room_id, v_actor, p_reported_user_id, p_category, v_details)
  returning id into v_report_id;

  insert into public.gamewave_audit_events(room_id, actor_user_id, event_type, details)
  values(p_room_id, v_actor, 'room.member_reported',
    jsonb_build_object('report_id', v_report_id, 'reported_user_id', p_reported_user_id, 'category', p_category));
  return v_report_id;
end;
$$;

create or replace function gamewave_private.gamewave_list_room_reports(p_room_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = pg_catalog, public, auth, pg_temp
as $$
declare
  v_actor uuid := auth.uid();
  v_host uuid;
  v_reports jsonb;
begin
  if v_actor is null then raise exception 'authentication_required' using errcode = '28000'; end if;
  select r.host_user_id into v_host from public.gamewave_rooms r where r.id = p_room_id;
  if not found then raise exception 'room_not_found'; end if;
  if v_host <> v_actor then raise exception 'host_permission_required' using errcode = '42501'; end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', r.id,
    'reporter_user_id', r.reporter_user_id,
    'reported_user_id', r.reported_user_id,
    'category', r.category,
    'details', r.details,
    'status', r.status,
    'created_at', r.created_at,
    'resolved_by', r.resolved_by,
    'resolved_at', r.resolved_at
  ) order by r.created_at desc), '[]'::jsonb)
  into v_reports
  from public.gamewave_room_reports r
  where r.room_id = p_room_id;
  return v_reports;
end;
$$;

create or replace function gamewave_private.gamewave_review_room_report(
  p_report_id uuid,
  p_status text
)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public, auth, pg_temp
as $$
declare
  v_actor uuid := auth.uid();
  v_room_id uuid;
  v_host uuid;
begin
  if v_actor is null then raise exception 'authentication_required' using errcode = '28000'; end if;
  if p_status not in ('reviewing', 'resolved', 'dismissed') then raise exception 'invalid_report_status'; end if;
  select rr.room_id into v_room_id
  from public.gamewave_room_reports rr
  where rr.id = p_report_id
  for update;
  if not found then raise exception 'room_report_not_found'; end if;
  select r.host_user_id into v_host from public.gamewave_rooms r where r.id = v_room_id;
  if v_host <> v_actor then raise exception 'host_permission_required' using errcode = '42501'; end if;

  update public.gamewave_room_reports
  set status = p_status,
      resolved_by = v_actor,
      resolved_at = case when p_status in ('resolved', 'dismissed') then now() else null end
  where id = p_report_id;

  insert into public.gamewave_audit_events(room_id, actor_user_id, event_type, details)
  values(v_room_id, v_actor, 'room.report_' || p_status, jsonb_build_object('report_id', p_report_id));
end;
$$;

-- Explicitly restrict all privileged moderation implementations.
revoke all on function gamewave_private.gamewave_moderate_room_member(uuid,uuid,text,text,integer) from public, anon;
revoke all on function gamewave_private.gamewave_report_room_member(uuid,uuid,text,text) from public, anon;
revoke all on function gamewave_private.gamewave_list_room_reports(uuid) from public, anon;
revoke all on function gamewave_private.gamewave_review_room_report(uuid,text) from public, anon;
grant execute on function gamewave_private.gamewave_moderate_room_member(uuid,uuid,text,text,integer) to authenticated;
grant execute on function gamewave_private.gamewave_report_room_member(uuid,uuid,text,text) to authenticated;
grant execute on function gamewave_private.gamewave_list_room_reports(uuid) to authenticated;
grant execute on function gamewave_private.gamewave_review_room_report(uuid,text) to authenticated;

-- The public API is invoker-only and can only enter the private definer routines.
create or replace function public.gamewave_moderate_room_member(
  p_room_id uuid, p_target_user_id uuid, p_action text,
  p_reason text default null, p_duration_seconds integer default null
)
returns void language sql security invoker
set search_path = pg_catalog, gamewave_private, pg_temp
as $$ select gamewave_private.gamewave_moderate_room_member(p_room_id,p_target_user_id,p_action,p_reason,p_duration_seconds); $$;

create or replace function public.gamewave_report_room_member(
  p_room_id uuid, p_reported_user_id uuid, p_category text, p_details text default ''
)
returns uuid language sql security invoker
set search_path = pg_catalog, gamewave_private, pg_temp
as $$ select gamewave_private.gamewave_report_room_member(p_room_id,p_reported_user_id,p_category,p_details); $$;

create or replace function public.gamewave_list_room_reports(p_room_id uuid)
returns jsonb language sql security invoker
set search_path = pg_catalog, gamewave_private, pg_temp
as $$ select gamewave_private.gamewave_list_room_reports(p_room_id); $$;

create or replace function public.gamewave_review_room_report(p_report_id uuid, p_status text)
returns void language sql security invoker
set search_path = pg_catalog, gamewave_private, pg_temp
as $$ select gamewave_private.gamewave_review_room_report(p_report_id,p_status); $$;

revoke all on function public.gamewave_moderate_room_member(uuid,uuid,text,text,integer) from public, anon;
revoke all on function public.gamewave_report_room_member(uuid,uuid,text,text) from public, anon;
revoke all on function public.gamewave_list_room_reports(uuid) from public, anon;
revoke all on function public.gamewave_review_room_report(uuid,text) from public, anon;
grant execute on function public.gamewave_moderate_room_member(uuid,uuid,text,text,integer) to authenticated;
grant execute on function public.gamewave_report_room_member(uuid,uuid,text,text) to authenticated;
grant execute on function public.gamewave_list_room_reports(uuid) to authenticated;
grant execute on function public.gamewave_review_room_report(uuid,text) to authenticated;
