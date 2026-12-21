-- Consolidate LIVE room SELECT access without changing who can see a room.
-- Anonymous visitors retain public-audience access. Signed-in users retain host,
-- member, public-audience, and follower-audience access in one permissive policy.
-- Keep the explicit host branch because INSERT ... RETURNING relies on it.

begin;

drop policy if exists "live rooms are visible to their audience and members" on public.live_rooms;
drop policy if exists "hosts can read their own live rooms" on public.live_rooms;

create policy "public LIVE rooms are visible to their audience and members"
on public.live_rooms
for select
to anon
using (public.can_view_tikora_live_room(id));

create policy "hosts and audience members can read LIVE rooms"
on public.live_rooms
for select
to authenticated
using (
  host_id = (select auth.uid())
  or public.can_view_tikora_live_room(id)
);

commit;
