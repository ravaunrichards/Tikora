-- Tighten LIVE room visibility and make co-host publishing invitation-only.
-- SECURITY DEFINER helpers avoid recursive row-level security policy evaluation.

create or replace function public.is_tikora_live_room_member(p_room_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
set row_security = off
as $$
  select exists (
    select 1 from public.live_participants p
    where p.room_id = p_room_id and p.user_id = auth.uid()
  );
$$;

create or replace function public.can_view_tikora_live_room(p_room_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
set row_security = off
as $$
  select exists (
    select 1 from public.live_rooms r
    where r.id = p_room_id
      and (
        r.host_id = auth.uid()
        or public.is_tikora_live_room_member(r.id)
        or (r.status = 'live' and r.audience = 'public')
        or (
          r.status = 'live' and r.audience = 'followers'
          and exists (
            select 1 from public.follows f
            where f.follower_id = auth.uid() and f.followed_id = r.host_id
          )
        )
      )
  );
$$;

drop policy if exists "active public rooms are visible" on public.live_rooms;
create policy "live rooms are visible to their audience and members"
on public.live_rooms for select
using (public.can_view_tikora_live_room(id));

drop policy if exists "live participants are visible" on public.live_participants;
create policy "live participants are visible to room viewers"
on public.live_participants for select
using (user_id = auth.uid() or public.can_view_tikora_live_room(room_id));

drop policy if exists "users may join themselves or hosts may add co-hosts" on public.live_participants;
create policy "only room hosts can add live participants"
on public.live_participants for insert
with check (
  exists (
    select 1 from public.live_rooms r
    where r.id = room_id and r.host_id = auth.uid()
  )
  and (
    (user_id = auth.uid() and role = 'host')
    or (user_id <> auth.uid() and role = 'co_host')
  )
);

drop policy if exists "participants or hosts may update participation" on public.live_participants;
create policy "only room hosts may change participant roles"
on public.live_participants for update
using (
  exists (select 1 from public.live_rooms r where r.id = room_id and r.host_id = auth.uid())
)
with check (
  exists (select 1 from public.live_rooms r where r.id = room_id and r.host_id = auth.uid())
);

grant execute on function public.is_tikora_live_room_member(uuid) to anon, authenticated;
grant execute on function public.can_view_tikora_live_room(uuid) to anon, authenticated;
