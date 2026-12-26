-- Persist a selected TIKORA profile structure without changing the profile's content or relationships.
-- Existing and new accounts retain the original Tikora layout unless a user chooses another option.
begin;

alter table public.profiles
  add column if not exists profile_layout text not null default 'tikora-original';

alter table public.profiles
  alter column profile_layout set default 'tikora-original';

update public.profiles
set profile_layout = 'tikora-original'
where profile_layout is null
   or profile_layout not in (
     'tikora-original','social-network','short-video-creator','live-streamer',
     'professional-career','visual-portfolio','community-member','music-audio-creator',
     'creator-membership','gaming-profile','blogger-publisher','events-social-groups',
     'fitness-lifestyle','social-discovery','communication-profile','international-social',
     'meeting-virtual-presence'
   );

alter table public.profiles alter column profile_layout set not null;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'profiles_profile_layout_check'
      and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles
      add constraint profiles_profile_layout_check
      check (profile_layout in (
        'tikora-original','social-network','short-video-creator','live-streamer',
        'professional-career','visual-portfolio','community-member','music-audio-creator',
        'creator-membership','gaming-profile','blogger-publisher','events-social-groups',
        'fitness-lifestyle','social-discovery','communication-profile','international-social',
        'meeting-virtual-presence'
      ));
  end if;
end
$$;

comment on column public.profiles.profile_layout is
  'Selected Tikora profile structure. Changes presentation only; profile content and relationships remain unchanged.';

commit;
