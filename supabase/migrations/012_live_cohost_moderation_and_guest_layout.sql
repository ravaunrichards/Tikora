-- Separate host moderation and Co-host departure from the Multi-Guest participation system.
-- The existing live_participants table remains the only source of Co-host membership.

comment on column public.live_rooms.layout is
  'Multi-Guest participant stage layout. Co-host host composition is stored independently in cohost_format.';

create or replace function public.leave_tikora_cohost_room(p_room_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
set row_security = off
as $$
declare
  v_host_id uuid;
  v_removed integer := 0;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;

  select host_id into v_host_id
  from public.live_rooms
  where id = p_room_id
  for update;

  if not found then return false; end if;
  if v_host_id = auth.uid() then
    raise exception 'The LIVE host must end the room instead of leaving as a Co-host';
  end if;

  delete from public.live_participants
  where room_id = p_room_id
    and user_id = auth.uid()
    and role = 'co_host';
  get diagnostics v_removed = row_count;

  return v_removed > 0;
end;
$$;

create or replace function public.remove_tikora_live_cohost(
  p_room_id uuid,
  p_cohost_user uuid
)
returns boolean
language plpgsql
security definer
set search_path = public
set row_security = off
as $$
declare
  v_host_id uuid;
  v_membership_removed integer := 0;
  v_invites_cancelled integer := 0;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_cohost_user is null or p_cohost_user = auth.uid() then
    raise exception 'Choose another Co-host to remove';
  end if;

  select host_id into v_host_id
  from public.live_rooms
  where id = p_room_id and status = 'live'
  for update;

  if v_host_id is null or v_host_id <> auth.uid() then
    raise exception 'Only the LIVE host can remove a Co-host';
  end if;

  delete from public.live_participants
  where room_id = p_room_id
    and user_id = p_cohost_user
    and role = 'co_host';
  get diagnostics v_membership_removed = row_count;

  update public.live_invitations
  set status = 'cancelled', responded_at = now()
  where room_id = p_room_id
    and invited_user = p_cohost_user
    and status = 'pending';
  get diagnostics v_invites_cancelled = row_count;

  return v_membership_removed > 0 or v_invites_cancelled > 0;
end;
$$;

revoke all on function public.leave_tikora_cohost_room(uuid) from public, anon;
revoke all on function public.remove_tikora_live_cohost(uuid, uuid) from public, anon;
grant execute on function public.leave_tikora_cohost_room(uuid) to authenticated;
grant execute on function public.remove_tikora_live_cohost(uuid, uuid) to authenticated;
