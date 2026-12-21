-- Remove a redundant authenticated SELECT policy on live_rooms.
-- can_view_tikora_live_room(id) already grants the host access, so the audience/member
-- policy covers the same host-read case without changing effective visibility.

begin;

drop policy if exists "hosts can read their own live rooms" on public.live_rooms;

commit;
