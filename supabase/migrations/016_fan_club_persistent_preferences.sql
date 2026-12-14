-- Persist Fan Club presentation and private-community settings per creator.
alter table public.fan_clubs
  add column if not exists show_badges boolean not null default true,
  add column if not exists highlight_top_supporters boolean not null default true,
  add column if not exists community_link text;

alter table public.fan_clubs
  drop constraint if exists fan_clubs_community_link_length_check;
alter table public.fan_clubs
  add constraint fan_clubs_community_link_length_check
  check (community_link is null or char_length(community_link) <= 2048);
