-- Unified, provenance-first audio catalogue and per-user sound selections.
-- Assets remain unavailable until an operator verifies the individual licence and file.
begin;

create table if not exists public.audio_assets (
  id text primary key,
  title text not null,
  description text not null default '',
  original_filename text not null,
  source_name text not null,
  source_page_url text not null check (source_page_url ~ '^https://'),
  download_page_url text not null check (download_page_url ~ '^https://'),
  storage_path text not null unique,
  mime_type text not null check (mime_type in ('audio/mpeg','audio/mp3','audio/ogg','audio/wav','audio/x-wav','audio/flac','audio/mp4','audio/x-m4a','audio/aac')),
  file_size_bytes bigint not null check (file_size_bytes > 0),
  duration_ms integer not null check (duration_ms > 0),
  sample_rate_hz integer not null check (sample_rate_hz > 0),
  channels smallint not null check (channels between 1 and 8),
  sha256 text not null unique check (sha256 ~ '^[a-f0-9]{64}$'),
  categories text[] not null default '{}',
  tags text[] not null default '{}',
  licence_name text not null,
  licence_version text,
  licence_url text not null check (licence_url ~ '^https://'),
  attribution_text text,
  copyright_owner text,
  commercial_use_allowed boolean not null default false,
  redistribution_allowed boolean not null default false,
  modification_allowed boolean not null default false,
  licence_verified_at timestamptz,
  downloaded_at timestamptz,
  verified_at timestamptz,
  verification_status text not null default 'pending'
    check (verification_status in ('pending','approved','verified','rejected')),
  is_active boolean not null default false,
  asset_version integer not null default 1 check (asset_version > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint audio_asset_activation_requires_verification check (
    not is_active or (
      verification_status = 'verified'
      and licence_verified_at is not null
      and verified_at is not null
      and downloaded_at is not null
      and commercial_use_allowed
      and redistribution_allowed
    )
  )
);

create index if not exists audio_assets_active_category_idx
  on public.audio_assets using gin(categories) where is_active = true;
create index if not exists audio_assets_active_title_idx
  on public.audio_assets (lower(title)) where is_active = true;

alter table public.audio_assets enable row level security;
revoke all on table public.audio_assets from public, anon, authenticated;
grant select on table public.audio_assets to authenticated;
drop policy if exists "authenticated users read verified active audio assets" on public.audio_assets;
create policy "authenticated users read verified active audio assets"
  on public.audio_assets for select to authenticated
  using (is_active = true and verification_status = 'verified');

create table if not exists public.audio_asset_preferences (
  user_id uuid not null references public.profiles(id) on delete cascade,
  category text not null check (category in (
    'ringtones','video_call_ringtones','notifications','messages','voice_reactions',
    'laughter_applause','animals_wildlife','vehicles_engines','instruments',
    'environment_weather','footsteps_movement','household','virtual_gifts',
    'celebrations','cultural_traditional','jamaican_caribbean','interface_feedback'
  )),
  asset_id text references public.audio_assets(id) on delete set null,
  enabled boolean not null default true,
  updated_at timestamptz not null default now(),
  primary key (user_id, category)
);

alter table public.audio_asset_preferences enable row level security;
revoke all on table public.audio_asset_preferences from public, anon, authenticated;
grant select, insert, update, delete on table public.audio_asset_preferences to authenticated;
drop policy if exists "users manage own audio preferences" on public.audio_asset_preferences;
create policy "users manage own audio preferences"
  on public.audio_asset_preferences for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- Enforce verified-asset selection in the database, not only in the client helper.
create or replace function public.enforce_verified_audio_preference()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $audio$
begin
  if new.asset_id is not null and not exists (
    select 1 from public.audio_assets a
    where a.id = new.asset_id
      and a.is_active = true
      and a.verification_status = 'verified'
      and a.licence_verified_at is not null
      and a.commercial_use_allowed = true
      and a.redistribution_allowed = true
      and new.category = any(a.categories)
  ) then
    raise exception 'Audio preference must reference an active, licence-verified asset';
  end if;
  return new;
end;
$audio$;
revoke all on function public.enforce_verified_audio_preference() from public, anon, authenticated;
drop trigger if exists enforce_verified_audio_preference on public.audio_asset_preferences;
create trigger enforce_verified_audio_preference
  before insert or update of asset_id on public.audio_asset_preferences
  for each row execute function public.enforce_verified_audio_preference();

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'tikora-audio', 'tikora-audio', false, 26214400,
  array['audio/mpeg','audio/mp3','audio/ogg','audio/wav','audio/x-wav','audio/flac','audio/mp4','audio/x-m4a','audio/aac']
)
on conflict (id) do update set
  public = false,
  file_size_limit = 26214400,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "authenticated users read active licensed audio" on storage.objects;
create policy "authenticated users read active licensed audio"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'tikora-audio'
    and exists (
      select 1 from public.audio_assets a
      where a.storage_path = storage.objects.name
        and a.is_active = true
        and a.verification_status = 'verified'
        and a.licence_verified_at is not null
        and a.commercial_use_allowed = true
        and a.redistribution_allowed = true
    )
  );

comment on table public.audio_assets is
  'Provenance-first catalogue. Rows are visible only after licence and file verification; no unverified file may be activated.';
comment on table public.audio_asset_preferences is
  'Per-user sound selections. A selected asset must be in the active verified catalogue.';
commit;
