-- Allow an authenticated host to refresh only their own active LIVE room lease.
-- This is SECURITY DEFINER because clients intentionally have no direct UPDATE
-- policy on live_rooms; the function exposes only this narrowly-scoped heartbeat.
create or replace function public.touch_tikora_live_room_host(p_room_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
set row_security = 'off'
as $function$
declare
  v_updated integer;
begin
  update public.live_rooms
  set last_host_seen_at = now()
  where id = p_room_id
    and host_id = (select auth.uid())
    and status = 'live';

  get diagnostics v_updated = row_count;
  return v_updated = 1;
end;
$function$;

revoke all on function public.touch_tikora_live_room_host(uuid)
  from public, anon;
grant execute on function public.touch_tikora_live_room_host(uuid)
  to authenticated;

comment on function public.touch_tikora_live_room_host(uuid)
  is 'Refreshes last_host_seen_at only for the authenticated owner of an active LIVE room.';
