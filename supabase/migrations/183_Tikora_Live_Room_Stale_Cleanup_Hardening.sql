-- Tikora LIVE stale-room lifecycle hardening.
-- A room receives a fresh lease whenever it enters LIVE. The cleanup worker
-- refreshes that lease while LiveKit reports any connected participant.
-- This prevents old live rows with NULL heartbeats from remaining discoverable.

create or replace function public.set_tikora_live_room_lifecycle_timestamps()
returns trigger
language plpgsql
set search_path = ''
as $function$
begin
  if tg_op = 'INSERT' then
    if new.status = 'live' then
      new.started_at := now();
      new.last_host_seen_at := now();
      new.ended_at := null;
    elsif new.status = 'ended' then
      new.ended_at := coalesce(new.ended_at, now());
    end if;
    return new;
  end if;

  if new.status = 'live' and old.status is distinct from 'live' then
    new.started_at := now();
    new.last_host_seen_at := now();
    new.ended_at := null;
  elsif new.status = 'ended' and old.status is distinct from 'ended' then
    new.ended_at := coalesce(new.ended_at, now());
  end if;

  return new;
end
$function$;

drop trigger if exists trg_tikora_live_room_lifecycle_timestamps
  on public.live_rooms;

create trigger trg_tikora_live_room_lifecycle_timestamps
before insert or update of status
on public.live_rooms
for each row
execute function public.set_tikora_live_room_lifecycle_timestamps();

comment on column public.live_rooms.last_host_seen_at is
  'LIVE room lease timestamp: initialized when a room enters LIVE and refreshed while LiveKit confirms at least one connected participant. The stale-room worker closes an empty or missing provider room after the ten-minute grace period.';
