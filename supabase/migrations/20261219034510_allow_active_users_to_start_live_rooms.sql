-- Allow every authenticated active account to start a LIVE room.
-- Replace overlapping permissive INSERT policies: PostgreSQL ORs permissive
-- policies together, so the old self-host policy could bypass account status.

drop policy if exists "users can create their own live rooms" on public.live_rooms;
drop policy if exists "active accounts can create LIVE rooms" on public.live_rooms;

create policy "active authenticated users can create their own LIVE rooms"
on public.live_rooms
for insert
to authenticated
with check (
  (select auth.uid()) = host_id
  and private.is_tikora_account_active((select auth.uid()))
);
