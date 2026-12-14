-- Shared, independent event schedules for the Noticeboard, Guest Showdown and LIVE Show.
-- Event times are intentionally nullable: no event date is invented by this migration.
create table if not exists public.tikora_feature_countdowns (
  feature_key text primary key
    check (feature_key in ('noticeboard', 'guest_showdown', 'live_show')),
  title text not null,
  description text not null default '',
  starts_at timestamptz,
  ends_at timestamptz,
  is_visible boolean not null default true,
  updated_at timestamptz not null default now(),
  constraint tikora_feature_countdowns_valid_window
    check (starts_at is null or ends_at is null or ends_at > starts_at)
);

insert into public.tikora_feature_countdowns (feature_key, title, description)
values
  ('noticeboard', 'Noticeboard', 'Community announcements and scheduled updates.'),
  ('guest_showdown', 'Guest Showdown', 'A featured creator showdown with its own event schedule.'),
  ('live_show', 'LIVE Show', 'The next featured Tikora LIVE programme.')
on conflict (feature_key) do nothing;

alter table public.tikora_feature_countdowns enable row level security;

drop policy if exists "published Tikora countdowns are visible" on public.tikora_feature_countdowns;
create policy "published Tikora countdowns are visible"
  on public.tikora_feature_countdowns
  for select
  using (is_visible = true);

-- Public clients may read schedules, but cannot publish or alter platform event dates.
revoke insert, update, delete on public.tikora_feature_countdowns from anon, authenticated;
grant select on public.tikora_feature_countdowns to anon, authenticated;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'tikora_feature_countdowns'
  ) then
    alter publication supabase_realtime add table public.tikora_feature_countdowns;
  end if;
end;
$$;
