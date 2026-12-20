-- Apply account lifecycle and mutual-block enforcement to every LIVE room read path.
-- Anonymous viewers may still watch active public rooms; inactive hosts and
-- blocked/inactive authenticated viewers are denied before audience checks.

begin;

create or replace function public.can_view_tikora_live_room(p_room_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
set row_security = off
as $$
  select exists (
    select 1
    from public.live_rooms r
    where r.id = p_room_id
      and not public.is_tikora_user_blocked(r.host_id)
      and (
        r.host_id = auth.uid()
        or public.is_tikora_live_room_member(r.id)
        or (r.status = 'live' and r.audience = 'public')
        or (
          r.status = 'live' and r.audience = 'followers'
          and exists (
            select 1
            from public.follows f
            where f.follower_id = auth.uid()
              and f.followed_id = r.host_id
          )
        )
      )
  );
$$;

grant execute on function public.can_view_tikora_live_room(uuid) to anon, authenticated;

commit;
