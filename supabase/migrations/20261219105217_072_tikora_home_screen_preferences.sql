-- Persist the home-screen wallpaper selection and display preferences per Tikora account.
begin;

alter table public.account_preferences
  add column if not exists home_wallpaper_id text not null default 'aurora',
  add column if not exists home_theme text not null default 'dark'
    check (home_theme in ('dark', 'amoled', 'light')),
  add column if not exists home_layout text not null default 'comfortable'
    check (home_layout in ('comfortable', 'compact', 'immersive'));

comment on column public.account_preferences.home_wallpaper_id is
  'Selected Tikora wallpaper catalogue ID; custom uploads are stored locally on the user device.';
comment on column public.account_preferences.home_theme is
  'Tikora app appearance preference: dark, amoled, or light.';
comment on column public.account_preferences.home_layout is
  'Tikora home layout preference: comfortable, compact, or immersive.';

commit;
