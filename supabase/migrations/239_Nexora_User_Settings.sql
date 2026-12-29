-- NEXORA per-user settings foundation.
-- Uses the existing TIKORA Supabase Auth and profiles identity; no duplicate account table.
create table public.nexora_user_settings (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  edition text not null default 'nexora-11'
    check (char_length(edition) between 1 and 100),
  appearance jsonb not null default '{"theme":"dark","wallpaper":"aurora","accent":"blue"}'::jsonb
    check (jsonb_typeof(appearance) = 'object'),
  desktop_preferences jsonb not null default '{}'::jsonb
    check (jsonb_typeof(desktop_preferences) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.nexora_user_settings is
  'Private NEXORA preferences keyed to the authenticated TIKORA profile. Browser workspace file blobs remain local unless a separately approved storage service is implemented.';

alter table public.nexora_user_settings enable row level security;

revoke all on table public.nexora_user_settings from anon;
grant select, insert, update, delete on table public.nexora_user_settings to authenticated;

create policy nexora_user_settings_select_own
  on public.nexora_user_settings
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy nexora_user_settings_insert_own
  on public.nexora_user_settings
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy nexora_user_settings_update_own
  on public.nexora_user_settings
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy nexora_user_settings_delete_own
  on public.nexora_user_settings
  for delete to authenticated
  using ((select auth.uid()) = user_id);
