-- Phase 10: room-scoped LIVE viewer moderation.
-- A host may remove a viewer for this session or ban them from rejoining this room.
-- No wallet, gifting, ranking, or historical LIVE data is modified.

begin;

create table if not exists public.live_room_viewer_bans (
  room_id uuid not null references public.live_rooms(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  banned_by uuid not null references public.profiles(id) on delete restrict,
  reason text not null default 'Host moderation'
    check (char_length(reason) between 1 and 240),
  created_at timestamptz not null default now(),
  primary key (room_id, user_id)
);

alter table public.live_room_viewer_bans enable row level security;
revoke all on public.live_room_viewer_bans from public, anon, authenticated;
grant all on public.live_room_viewer_bans to service_role;

create index if not exists live_room_viewer_bans_user_created_idx
  on public.live_room_viewer_bans(user_id, created_at desc);

comment on table public.live_room_viewer_bans is
  'Private, room-scoped LIVE viewer bans. Only trusted server-side moderation workflows can read or write this table.';

-- Preserve the existing account lifecycle, block, audience, host and participant rules,
-- while denying authenticated users who were banned from this particular LIVE room.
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
        auth.uid() is null
        or not exists (
          select 1
          from public.live_room_viewer_bans b
          where b.room_id = r.id
            and b.user_id = auth.uid()
        )
      )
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
