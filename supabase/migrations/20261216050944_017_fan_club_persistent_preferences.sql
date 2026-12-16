-- Keep private Fan Club invite URLs and creator-only presentation preferences
-- outside fan_clubs, whose enabled rows are readable by the wider community.
create table if not exists public.fan_club_private_settings (
  fan_club_id uuid primary key references public.fan_clubs(id) on delete cascade,
  show_badges boolean not null default true,
  highlight_top_supporters boolean not null default true,
  community_link text,
  updated_at timestamptz not null default now(),
  constraint fan_club_private_settings_link_length_check
    check (community_link is null or char_length(community_link) <= 2048)
);

alter table public.fan_club_private_settings enable row level security;

drop policy if exists "fan club owners manage private settings"
  on public.fan_club_private_settings;
create policy "fan club owners manage private settings"
on public.fan_club_private_settings for all
to authenticated
using (
  exists (
    select 1 from public.fan_clubs c
    where c.id = fan_club_id and c.creator_id = auth.uid()
  )
)
with check (
  exists (
    select 1 from public.fan_clubs c
    where c.id = fan_club_id and c.creator_id = auth.uid()
  )
);

grant select, insert, update, delete on public.fan_club_private_settings to authenticated;
