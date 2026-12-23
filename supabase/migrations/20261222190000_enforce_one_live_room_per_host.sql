-- Enforce one active broadcast per host at the database boundary.
-- Scheduled initialization rows are excluded so scheduled workflows remain unaffected.
create unique index if not exists live_rooms_one_live_room_per_host_idx
  on public.live_rooms (host_id)
  where status = 'live';
