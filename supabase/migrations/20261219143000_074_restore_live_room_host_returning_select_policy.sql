-- Restore the explicit host SELECT policy required by INSERT ... RETURNING.
-- The audience/member helper queries live_rooms and cannot reliably authorize the
-- just-inserted row while PostgreSQL evaluates the INSERT RETURNING expression.
-- This policy exposes only rows owned by the authenticated host.

begin;

drop policy if exists "hosts can read their own live rooms" on public.live_rooms;
create policy "hosts can read their own live rooms"
on public.live_rooms
for select
to authenticated
using (host_id = (select auth.uid()));

commit;
