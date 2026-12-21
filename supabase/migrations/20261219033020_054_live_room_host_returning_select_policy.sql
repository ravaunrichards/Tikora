-- Permit a host to read their own newly created room in the same INSERT ... RETURNING.
-- This is needed by the authenticated LIVE Studio create flow and does not expose other rooms.

begin;

drop policy if exists "hosts can read their own live rooms" on public.live_rooms;
create policy "hosts can read their own live rooms"
on public.live_rooms
for select
to authenticated
using (host_id = (select auth.uid()));

commit;
