-- TIKORA LIVE co-host workflow.
-- Co-hosts are independent broadcasters on one LIVE screen. This is not the
-- multi-guest feature. The host plus up to three co-hosts can occupy one room.

alter table public.live_sessions
  add column if not exists cohost_layout text not null default 'grid_2';

alter table public.live_sessions
  drop constraint if exists live_sessions_cohost_layout_check;
alter table public.live_sessions
  add constraint live_sessions_cohost_layout_check
  check (cohost_layout in ('grid_2', 'grid_3', 'grid_4', 'versus_1v1', 'versus_2v2'));

create table if not exists public.live_cohost_invitations (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.live_sessions(id) on delete cascade,
  inviter_user_id uuid not null references auth.users(id) on delete cascade,
  invitee_user_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'pending'
    check (status in ('pending','accepted','declined','cancelled','expired')),
  expires_at timestamptz not null default (now() + interval '2 minutes'),
  responded_at timestamptz,
  created_at timestamptz not null default now(),
  constraint live_cohost_invitation_not_self check (inviter_user_id <> invitee_user_id)
);

create unique index if not exists live_cohost_one_pending_invite_idx
  on public.live_cohost_invitations (session_id, invitee_user_id)
  where status = 'pending';

create index if not exists live_cohost_invitee_pending_idx
  on public.live_cohost_invitations (invitee_user_id, created_at desc)
  where status = 'pending';

alter table public.live_cohost_invitations enable row level security;

drop policy if exists "TIKORA cohost invitations visible to parties" on public.live_cohost_invitations;
create policy "TIKORA cohost invitations visible to parties"
  on public.live_cohost_invitations for select to authenticated
  using (
    invitee_user_id = (select auth.uid())
    or inviter_user_id = (select auth.uid())
  );

revoke insert, update, delete on public.live_cohost_invitations from anon, authenticated;
grant select on public.live_cohost_invitations to authenticated;

-- Let active LIVE participants read the session metadata needed to reconnect.
-- SECURITY DEFINER avoids recursive RLS between live_sessions and live_participants.
create or replace function private.tikora_is_active_live_participant(target_session_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $active_live_member$
  select auth.uid() is not null and exists (
    select 1 from public.live_participants lp
    where lp.session_id = target_session_id
      and lp.user_id = auth.uid()
      and lp.status = 'active'
  );
$active_live_member$;

revoke all on function private.tikora_is_active_live_participant(uuid) from public;
grant execute on function private.tikora_is_active_live_participant(uuid) to authenticated;

drop policy if exists "TIKORA active LIVE participants can read session" on public.live_sessions;
create policy "TIKORA active LIVE participants can read session"
  on public.live_sessions for select to authenticated
  using (
    host_user_id = (select auth.uid())
    or private.tikora_is_active_live_participant(id)
  );

-- The host selects the screen arrangement; clients cannot bypass allowed layouts.
create or replace function public.tikora_set_live_cohost_layout(
  p_session_id uuid,
  p_layout text
) returns void
language plpgsql security definer set search_path = ''
as $set_layout$
declare
  v_session public.live_sessions%rowtype;
  v_hosts integer;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_layout not in ('grid_2','grid_3','grid_4','versus_1v1','versus_2v2') then
    raise exception 'Unsupported co-host layout';
  end if;

  select * into v_session
  from public.live_sessions
  where id = p_session_id
  for update;

  if not found or v_session.host_user_id <> auth.uid() then
    raise exception 'Only the LIVE host can change the co-host layout';
  end if;

  select 1 + count(*) into v_hosts
  from public.live_participants
  where session_id = p_session_id
    and role = 'cohost'
    and status = 'active';

  if p_layout in ('grid_2','versus_1v1') and v_hosts <> 2 then
    raise exception 'This layout requires exactly two active hosts';
  end if;
  if p_layout = 'grid_3' and v_hosts <> 3 then
    raise exception 'This layout requires exactly three active hosts';
  end if;
  if p_layout in ('grid_4','versus_2v2') and v_hosts <> 4 then
    raise exception 'This layout requires exactly four active hosts';
  end if;

  update public.live_sessions set cohost_layout = p_layout, updated_at = now()
  where id = p_session_id;
end;
$set_layout$;

-- The session row is locked while capacity is checked so concurrent invitations
-- cannot overbook co-host seats.
create or replace function public.tikora_invite_live_cohost(
  p_session_id uuid,
  p_invitee_user_id uuid
) returns uuid
language plpgsql security definer set search_path = ''
as $invite_cohost$
declare
  v_session public.live_sessions%rowtype;
  v_active integer;
  v_pending integer;
  v_invitation_id uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_invitee_user_id is null or p_invitee_user_id = auth.uid() then
    raise exception 'Choose another active account';
  end if;

  select * into v_session
  from public.live_sessions
  where id = p_session_id
  for update;

  if not found or v_session.host_user_id <> auth.uid() then
    raise exception 'Only the LIVE host can invite co-hosts';
  end if;
  if v_session.status <> 'live' or not v_session.allow_cohost then
    raise exception 'Co-host invitations are not available for this LIVE';
  end if;

  if not exists (
    select 1 from public.profiles p
    where p.id = p_invitee_user_id and p.account_status = 'active'
  ) then raise exception 'The invited account is unavailable'; end if;

  if private.tikora_accounts_block_each_other(p_invitee_user_id) then
    raise exception 'Co-host invitation is unavailable for this account';
  end if;

  if exists (
    select 1 from public.live_participants lp
    where lp.session_id = p_session_id
      and lp.user_id = p_invitee_user_id
      and lp.status = 'active'
  ) then raise exception 'This account already participates in the LIVE'; end if;

  update public.live_cohost_invitations
  set status = 'expired', responded_at = now()
  where session_id = p_session_id and status = 'pending' and expires_at <= now();

  select count(*) into v_active
  from public.live_participants lp
  where lp.session_id = p_session_id and lp.role = 'cohost' and lp.status = 'active';

  select count(*) into v_pending
  from public.live_cohost_invitations i
  where i.session_id = p_session_id and i.status = 'pending' and i.expires_at > now();

  if v_active + v_pending >= v_session.max_cohosts then
    raise exception 'No co-host seats are available';
  end if;

  insert into public.live_cohost_invitations (session_id, inviter_user_id, invitee_user_id)
  values (p_session_id, auth.uid(), p_invitee_user_id)
  returning id into v_invitation_id;

  return v_invitation_id;
end;
$invite_cohost$;

create or replace function public.tikora_respond_live_cohost_invitation(
  p_invitation_id uuid,
  p_accept boolean
) returns uuid
language plpgsql security definer set search_path = ''
as $respond_cohost$
declare
  v_invitation public.live_cohost_invitations%rowtype;
  v_session public.live_sessions%rowtype;
  v_active integer;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;

  select * into v_invitation
  from public.live_cohost_invitations
  where id = p_invitation_id
  for update;

  if not found or v_invitation.invitee_user_id <> auth.uid() then
    raise exception 'Invitation not found';
  end if;
  if v_invitation.status <> 'pending' or v_invitation.expires_at <= now() then
    update public.live_cohost_invitations
      set status = 'expired', responded_at = now()
      where id = p_invitation_id and status = 'pending';
    raise exception 'This invitation has expired';
  end if;

  select * into v_session
  from public.live_sessions
  where id = v_invitation.session_id
  for update;

  if not found or v_session.status <> 'live' or not v_session.allow_cohost then
    update public.live_cohost_invitations set status = 'expired', responded_at = now()
    where id = p_invitation_id;
    raise exception 'This LIVE is no longer accepting co-hosts';
  end if;

  if not p_accept then
    update public.live_cohost_invitations set status = 'declined', responded_at = now()
    where id = p_invitation_id;
    return v_invitation.session_id;
  end if;

  if auth.uid() = v_session.host_user_id then
    raise exception 'The LIVE host cannot accept a co-host invitation to their own session';
  end if;

  if not exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.account_status = 'active'
  ) or private.tikora_accounts_block_each_other(v_session.host_user_id) then
    raise exception 'You are not eligible to join this LIVE as a co-host';
  end if;

  if exists (
    select 1 from public.live_participants lp
    where lp.session_id = v_session.id
      and lp.user_id = auth.uid()
      and lp.status = 'active'
      and lp.role <> 'cohost'
  ) then
    raise exception 'You are already participating in this LIVE with another role';
  end if;

  select count(*) into v_active
  from public.live_participants lp
  where lp.session_id = v_session.id and lp.role = 'cohost' and lp.status = 'active';

  if v_active >= v_session.max_cohosts then
    raise exception 'No co-host seats are available';
  end if;

  insert into public.live_participants (
    session_id, user_id, role, status, invited_by, joined_at, left_at
  ) values (
    v_session.id, auth.uid(), 'cohost', 'active', v_invitation.inviter_user_id, now(), null
  )
  on conflict (session_id, user_id) do update
    set role = 'cohost', status = 'active', invited_by = excluded.invited_by,
        joined_at = now(), left_at = null;

  update public.live_cohost_invitations
    set status = 'accepted', responded_at = now()
    where id = p_invitation_id;

  return v_session.id;
end;
$respond_cohost$;

create or replace function public.tikora_remove_live_cohost(
  p_session_id uuid,
  p_cohost_user_id uuid
) returns void
language plpgsql security definer set search_path = ''
as $remove_cohost$
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if not exists (
    select 1 from public.live_sessions s
    where s.id = p_session_id and s.host_user_id = auth.uid()
  ) then raise exception 'Only the LIVE host can remove a co-host'; end if;

  update public.live_participants
  set status = 'removed', left_at = now()
  where session_id = p_session_id
    and user_id = p_cohost_user_id
    and role = 'cohost'
    and status = 'active';

  if not found then raise exception 'Active co-host not found'; end if;
end;
$remove_cohost$;

create or replace function public.tikora_leave_live_cohost(
  p_session_id uuid
) returns void
language plpgsql security definer set search_path = ''
as $leave_cohost$
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;

  update public.live_participants
  set status = 'left', left_at = now()
  where session_id = p_session_id
    and user_id = auth.uid()
    and role = 'cohost'
    and status = 'active';

  if not found then raise exception 'You are not an active co-host in this LIVE'; end if;
end;
$leave_cohost$;

-- No direct invitation writes or privileged participant-role edits are granted.
revoke all on function public.tikora_set_live_cohost_layout(uuid, text) from public;
revoke all on function public.tikora_invite_live_cohost(uuid, uuid) from public;
revoke all on function public.tikora_respond_live_cohost_invitation(uuid, boolean) from public;
revoke all on function public.tikora_remove_live_cohost(uuid, uuid) from public;
revoke all on function public.tikora_leave_live_cohost(uuid) from public;

grant execute on function public.tikora_set_live_cohost_layout(uuid, text) to authenticated;
grant execute on function public.tikora_invite_live_cohost(uuid, uuid) to authenticated;
grant execute on function public.tikora_respond_live_cohost_invitation(uuid, boolean) to authenticated;
grant execute on function public.tikora_remove_live_cohost(uuid, uuid) to authenticated;
grant execute on function public.tikora_leave_live_cohost(uuid) to authenticated;

comment on table public.live_cohost_invitations is
  'Host invitations for independent co-host broadcasters; distinct from multi-guest invitations.';


-- Enable invitation and participant state updates over Supabase Realtime when
-- the publication exists. This remains safe in plain PostgreSQL CI.
do $tikora_realtime$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    begin
      alter publication supabase_realtime add table public.live_cohost_invitations;
    exception when duplicate_object then
      null;
    end;
    begin
      alter publication supabase_realtime add table public.live_participants;
    exception when duplicate_object then
      null;
    end;
  end if;
end;
$tikora_realtime$;
