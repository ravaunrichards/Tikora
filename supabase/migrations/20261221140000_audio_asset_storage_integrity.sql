-- Phase 9 additive extension. Depends on PR #303 unified audio library migration.
begin;

alter table public.audio_assets alter column id set default (gen_random_uuid()::text);
do $$ begin
 if not exists(select 1 from pg_constraint where conrelid='public.audio_assets'::regclass and conname='audio_assets_id_uuid_format_check') then
  alter table public.audio_assets add constraint audio_assets_id_uuid_format_check
   check(id ~* '^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$');
 end if;
end $$;

alter table public.audio_assets
 add column if not exists availability_status text not null default 'unavailable',
 add column if not exists current_version_id uuid,
 add column if not exists attribution_required boolean not null default true;
do $$ begin
 if not exists(select 1 from pg_constraint where conrelid='public.audio_assets'::regclass and conname='audio_assets_availability_status_check') then
  alter table public.audio_assets add constraint audio_assets_availability_status_check
   check(availability_status in ('unavailable','available','withdrawn','quarantined'));
 end if;
 if not exists(select 1 from pg_constraint where conrelid='public.audio_assets'::regclass and conname='audio_assets_active_availability_check') then
  alter table public.audio_assets add constraint audio_assets_active_availability_check
   check(not is_active or availability_status='available');
 end if;
end $$;

create table if not exists public.audio_asset_categories(
 category_id text primary key, display_name text not null, description text not null default '',
 sort_order smallint not null unique, is_enabled boolean not null default true,
 created_at timestamptz not null default now()
);
insert into public.audio_asset_categories(category_id,display_name,description,sort_order) values
 ('ringtones','Telephone ringtones','Authentic telephone ringing recordings.',1),
 ('video_call_ringtones','Incoming video-call ringtones','Incoming video-call alert recordings.',2),
 ('notifications','Notifications','General app and system notification recordings.',3),
 ('messages','Messaging alerts','Message sent, received and messenger alert recordings.',4),
 ('voice_reactions','Human voices and reactions','Authentic human vocal reactions and short voice cues.',5),
 ('laughter_applause','Laughter, cheering and applause','Real audience laughter, cheering and applause recordings.',6),
 ('animals_wildlife','Animals and wildlife','Authentic animal and wildlife field recordings.',7),
 ('vehicles_engines','Vehicles and engines','Real vehicle, engine and transport recordings.',8),
 ('instruments','Musical instruments','Acoustic instrument recordings with documented provenance.',9),
 ('environment_weather','Environment and weather','Rain, wind, thunder and environmental field recordings.',10),
 ('footsteps_movement','Footsteps and movement','Real footsteps, movement and surface interaction recordings.',11),
 ('household','Household and everyday','Everyday household objects and domestic activity recordings.',12),
 ('virtual_gifts','Virtual gift effects','Authentic physical sound recordings selected for virtual gift cues.',13),
 ('celebrations','Celebrations and parties','Real celebration, party and festive crowd recordings.',14),
 ('cultural_traditional','Cultural and traditional instruments','Documented cultural and traditional instrument recordings.',15),
 ('jamaican_caribbean','Jamaican and Caribbean recordings','Recordings with verifiable Jamaican or Caribbean provenance.',16),
 ('interface_feedback','Interface feedback','Authentic recorded clicks, switches, taps and physical controls.',17)
on conflict(category_id) do nothing;

create table if not exists public.audio_asset_category_links(
 asset_id text not null references public.audio_assets(id) on delete restrict,
 category_id text not null references public.audio_asset_categories(category_id) on delete restrict,
 created_at timestamptz not null default now(), primary key(asset_id,category_id)
);
insert into public.audio_asset_category_links(asset_id,category_id)
select a.id,c.category_id from public.audio_assets a
cross join lateral unnest(a.categories) as x(category_id)
join public.audio_asset_categories c on c.category_id=x.category_id
on conflict do nothing;

create table if not exists public.audio_asset_versions(
 id uuid primary key default gen_random_uuid(),
 asset_id text not null references public.audio_assets(id) on delete restrict,
 version_number integer not null check(version_number>0),
 storage_path text not null unique check(storage_path<>'' and storage_path !~ '(^/|(^|/)\.\.?(\/|$))'),
 original_filename text not null,
 mime_type text not null check(mime_type in ('audio/mpeg','audio/mp3','audio/ogg','audio/wav','audio/x-wav','audio/flac','audio/mp4','audio/x-m4a','audio/aac')),
 file_size_bytes bigint not null check(file_size_bytes>0),
 duration_ms integer not null check(duration_ms>0),
 sample_rate_hz integer not null check(sample_rate_hz>0),
 bit_depth smallint check(bit_depth is null or bit_depth>0),
 channels smallint not null check(channels between 1 and 8),
 sha256 text not null unique check(sha256 ~ '^[a-f0-9]{64}$'),
 verification_status text not null default 'pending' check(verification_status in ('pending','approved','verified','rejected')),
 verified_at timestamptz, acquired_at timestamptz,
 parent_version_id uuid references public.audio_asset_versions(id) on delete restrict,
 created_at timestamptz not null default now(),
 created_by uuid references public.profiles(id) on delete set null,
 unique(asset_id,version_number), unique(id,asset_id),
 check((verification_status='verified' and verified_at is not null) or verification_status<>'verified')
);
create index if not exists audio_asset_versions_asset_idx on public.audio_asset_versions(asset_id,version_number desc);
create index if not exists audio_asset_versions_status_idx on public.audio_asset_versions(verification_status,created_at desc);

insert into public.audio_asset_versions(asset_id,version_number,storage_path,original_filename,mime_type,file_size_bytes,duration_ms,sample_rate_hz,channels,sha256,verification_status,verified_at,acquired_at)
select id,asset_version,storage_path,original_filename,mime_type,file_size_bytes,duration_ms,sample_rate_hz,channels,sha256,verification_status,verified_at,downloaded_at
from public.audio_assets on conflict(asset_id,version_number) do nothing;
update public.audio_assets a set current_version_id=v.id
from public.audio_asset_versions v where v.asset_id=a.id and v.version_number=a.asset_version and a.current_version_id is null;
do $$ begin
 if not exists(select 1 from pg_constraint where conrelid='public.audio_assets'::regclass and conname='audio_assets_current_version_asset_fk') then
  alter table public.audio_assets add constraint audio_assets_current_version_asset_fk
   foreign key(current_version_id,id) references public.audio_asset_versions(id,asset_id) on delete restrict;
 end if;
end $$;

create table if not exists public.audio_asset_checksums(
 id uuid primary key default gen_random_uuid(),
 version_id uuid not null references public.audio_asset_versions(id) on delete restrict,
 algorithm text not null default 'sha256' check(algorithm='sha256'),
 digest text not null check(digest ~ '^[a-f0-9]{64}$'),
 verified_at timestamptz, created_at timestamptz not null default now(),
 unique(algorithm,digest), unique(version_id,algorithm)
);
insert into public.audio_asset_checksums(version_id,digest,verified_at)
select id,sha256,verified_at from public.audio_asset_versions on conflict do nothing;

create table if not exists public.audio_asset_licences(
 id uuid primary key default gen_random_uuid(),
 asset_id text not null references public.audio_assets(id) on delete restrict,
 version_id uuid not null references public.audio_asset_versions(id) on delete restrict,
 licence_name text not null, licence_version text,
 licence_url text not null check(licence_url ~ '^https://'),
 evidence_path text,
 commercial_use_allowed boolean not null default false,
 redistribution_allowed boolean not null default false,
 modification_allowed boolean not null default false,
 attribution_required boolean not null default true,
 attribution_text text, copyright_owner text,
 review_status text not null default 'pending' check(review_status in ('pending','verified','rejected')),
 verified_at timestamptz, reviewed_by uuid references public.profiles(id) on delete set null,
 created_at timestamptz not null default now(),
 unique(asset_id,version_id,licence_url),
 check((review_status='verified' and verified_at is not null) or review_status<>'verified')
);
insert into public.audio_asset_licences(asset_id,version_id,licence_name,licence_version,licence_url,commercial_use_allowed,redistribution_allowed,modification_allowed,attribution_required,attribution_text,copyright_owner,review_status,verified_at)
select a.id,v.id,a.licence_name,a.licence_version,a.licence_url,a.commercial_use_allowed,a.redistribution_allowed,a.modification_allowed,a.attribution_required,a.attribution_text,a.copyright_owner,
 case when a.licence_verified_at is not null and a.commercial_use_allowed and a.redistribution_allowed then 'verified' else 'pending' end,a.licence_verified_at
from public.audio_assets a join public.audio_asset_versions v on v.id=a.current_version_id
on conflict(asset_id,version_id,licence_url) do nothing;

create table if not exists public.audio_asset_attributions(
 id uuid primary key default gen_random_uuid(),
 asset_id text not null references public.audio_assets(id) on delete restrict,
 version_id uuid not null references public.audio_asset_versions(id) on delete restrict,
 creator_name text, asset_title text not null, source_url text not null check(source_url ~ '^https://'),
 licence_name text not null, licence_url text not null check(licence_url ~ '^https://'),
 required_credit text, modifications_description text, created_at timestamptz not null default now(),
 unique(asset_id,version_id)
);
insert into public.audio_asset_attributions(asset_id,version_id,creator_name,asset_title,source_url,licence_name,licence_url,required_credit)
select a.id,v.id,a.copyright_owner,a.title,a.source_page_url,a.licence_name,a.licence_url,a.attribution_text
from public.audio_assets a join public.audio_asset_versions v on v.id=a.current_version_id
where a.attribution_text is not null or a.copyright_owner is not null
on conflict(asset_id,version_id) do nothing;

create table if not exists public.audio_asset_download_events(
 id uuid primary key default gen_random_uuid(),
 asset_id text not null references public.audio_assets(id) on delete restrict,
 version_id uuid not null references public.audio_asset_versions(id) on delete restrict,
 user_id uuid references public.profiles(id) on delete set null,
 event_type text not null check(event_type in ('preview_url_issued','download_url_issued','download_confirmed')),
 outcome text not null default 'success' check(outcome in ('success','denied','failed')),
 created_at timestamptz not null default now(), metadata jsonb not null default '{}'::jsonb
);
create index if not exists audio_asset_download_events_asset_idx on public.audio_asset_download_events(asset_id,created_at desc);
create index if not exists audio_asset_download_events_user_idx on public.audio_asset_download_events(user_id,created_at desc);

create table if not exists public.audio_asset_installations(
 id uuid primary key default gen_random_uuid(),
 asset_id text not null references public.audio_assets(id) on delete restrict,
 version_id uuid not null references public.audio_asset_versions(id) on delete restrict,
 platform text not null check(platform in ('web','android','ios','backend')),
 install_target text not null,
 status text not null default 'pending' check(status in ('pending','installed','failed','removed','rolled_back')),
 installed_by uuid references public.profiles(id) on delete set null,
 installed_at timestamptz,last_error text,created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique(asset_id,version_id,platform,install_target)
);
create index if not exists audio_asset_installations_status_idx on public.audio_asset_installations(status,updated_at desc);

do $$ begin
 if not exists(select 1 from pg_constraint where conrelid='public.audio_asset_preferences'::regclass and conname='audio_asset_preferences_category_fk') then
  alter table public.audio_asset_preferences add constraint audio_asset_preferences_category_fk
   foreign key(category) references public.audio_asset_categories(category_id) on delete restrict;
 end if;
end $$;

create or replace function public.validate_audio_asset_current_version()
returns trigger language plpgsql set search_path=pg_catalog,public as $$
begin
 if new.current_version_id is distinct from old.current_version_id
  or new.storage_path is distinct from old.storage_path
  or new.sha256 is distinct from old.sha256
  or new.asset_version is distinct from old.asset_version then
  if new.current_version_id is null or not exists(
   select 1 from public.audio_asset_versions v where v.id=new.current_version_id
    and v.asset_id=new.id and v.storage_path=new.storage_path
    and v.sha256=new.sha256 and v.version_number=new.asset_version
  ) then raise exception 'Current audio version must match an immutable registered version'; end if;
 end if;
 if new.is_active and (
  new.availability_status<>'available' or new.current_version_id is null
  or not exists(select 1 from public.audio_asset_versions v where v.id=new.current_version_id and v.asset_id=new.id and v.verification_status='verified' and v.verified_at is not null)
  or not exists(select 1 from public.audio_asset_licences l where l.asset_id=new.id and l.version_id=new.current_version_id and l.review_status='verified' and l.verified_at is not null and l.commercial_use_allowed and l.redistribution_allowed)
 ) then raise exception 'Activation requires a verified version and verified commercial redistribution licence'; end if;
 return new;
end $$;
revoke all on function public.validate_audio_asset_current_version() from public,anon,authenticated;
drop trigger if exists validate_audio_asset_current_version on public.audio_assets;
create trigger validate_audio_asset_current_version before update of current_version_id,storage_path,sha256,asset_version,is_active,availability_status
on public.audio_assets for each row execute function public.validate_audio_asset_current_version();

create or replace function public.prevent_audio_asset_version_mutation()
returns trigger language plpgsql set search_path=pg_catalog as $$
begin raise exception 'Audio asset versions are immutable; create a new version instead'; end $$;
revoke all on function public.prevent_audio_asset_version_mutation() from public,anon,authenticated;
drop trigger if exists prevent_audio_asset_version_update on public.audio_asset_versions;
create trigger prevent_audio_asset_version_update before update or delete on public.audio_asset_versions
for each row execute function public.prevent_audio_asset_version_mutation();

create or replace function public.set_current_audio_asset_version(p_asset_id text,p_version_id uuid)
returns void language plpgsql security invoker set search_path=pg_catalog,public as $$
declare v public.audio_asset_versions%rowtype; l public.audio_asset_licences%rowtype;
begin
 select * into v from public.audio_asset_versions where id=p_version_id and asset_id=p_asset_id for update;
 if not found or v.acquired_at is null or v.verification_status<>'verified' or v.verified_at is null then
  raise exception 'Audio version is missing or has not passed technical verification';
 end if;
 select * into l from public.audio_asset_licences
 where asset_id=p_asset_id and version_id=p_version_id and review_status='verified'
  and verified_at is not null and commercial_use_allowed and redistribution_allowed
 order by verified_at desc limit 1;
 if not found then raise exception 'No verified commercial redistribution licence for this version'; end if;
 update public.audio_assets set
  storage_path=v.storage_path,sha256=v.sha256,original_filename=v.original_filename,mime_type=v.mime_type,
  file_size_bytes=v.file_size_bytes,duration_ms=v.duration_ms,sample_rate_hz=v.sample_rate_hz,
  channels=v.channels,asset_version=v.version_number,current_version_id=v.id,
  verification_status='verified',verified_at=v.verified_at,downloaded_at=coalesce(v.acquired_at,downloaded_at),
  licence_name=l.licence_name,licence_version=l.licence_version,licence_url=l.licence_url,
  commercial_use_allowed=l.commercial_use_allowed,redistribution_allowed=l.redistribution_allowed,
  modification_allowed=l.modification_allowed,attribution_required=l.attribution_required,
  attribution_text=l.attribution_text,copyright_owner=l.copyright_owner,licence_verified_at=l.verified_at,
  is_active=true,availability_status='available',updated_at=now()
 where id=p_asset_id;
end $$;
revoke all on function public.set_current_audio_asset_version(text,uuid) from public,anon,authenticated;
grant execute on function public.set_current_audio_asset_version(text,uuid) to service_role;

alter table public.audio_asset_categories enable row level security;
alter table public.audio_asset_category_links enable row level security;
alter table public.audio_asset_versions enable row level security;
alter table public.audio_asset_checksums enable row level security;
alter table public.audio_asset_licences enable row level security;
alter table public.audio_asset_attributions enable row level security;
alter table public.audio_asset_download_events enable row level security;
alter table public.audio_asset_installations enable row level security;

revoke all on public.audio_asset_categories,public.audio_asset_category_links,public.audio_asset_versions,
 public.audio_asset_checksums,public.audio_asset_licences,public.audio_asset_attributions,
 public.audio_asset_download_events,public.audio_asset_installations from public,anon,authenticated;
grant select on public.audio_asset_categories,public.audio_asset_category_links,public.audio_asset_versions,
 public.audio_asset_licences,public.audio_asset_attributions,public.audio_asset_download_events to authenticated;
grant all on public.audio_asset_categories,public.audio_asset_category_links,public.audio_asset_versions,
 public.audio_asset_checksums,public.audio_asset_licences,public.audio_asset_attributions,
 public.audio_asset_download_events,public.audio_asset_installations to service_role;

drop policy if exists "authenticated users read audio categories" on public.audio_asset_categories;
create policy "authenticated users read audio categories" on public.audio_asset_categories
 for select to authenticated using(is_enabled);
drop policy if exists "authenticated users read categories of active audio" on public.audio_asset_category_links;
create policy "authenticated users read categories of active audio" on public.audio_asset_category_links
 for select to authenticated using(exists(select 1 from public.audio_assets a where a.id=asset_id and a.is_active and a.verification_status='verified' and a.availability_status='available'));
drop policy if exists "authenticated users read current verified audio versions" on public.audio_asset_versions;
create policy "authenticated users read current verified audio versions" on public.audio_asset_versions
 for select to authenticated using(verification_status='verified' and exists(select 1 from public.audio_assets a where a.id=asset_id and a.current_version_id=audio_asset_versions.id and a.is_active and a.availability_status='available'));
drop policy if exists "authenticated users read licences for active audio" on public.audio_asset_licences;
create policy "authenticated users read licences for active audio" on public.audio_asset_licences
 for select to authenticated using(review_status='verified' and exists(select 1 from public.audio_assets a where a.id=asset_id and a.is_active and a.availability_status='available'));
drop policy if exists "authenticated users read attribution for active audio" on public.audio_asset_attributions;
create policy "authenticated users read attribution for active audio" on public.audio_asset_attributions
 for select to authenticated using(exists(select 1 from public.audio_assets a where a.id=asset_id and a.is_active and a.availability_status='available'));
drop policy if exists "users read their own audio download events" on public.audio_asset_download_events;
create policy "users read their own audio download events" on public.audio_asset_download_events
 for select to authenticated using(user_id=(select auth.uid()));

do $$ begin
 if not exists(select 1 from storage.buckets where id='tikora-audio') then
  raise exception 'Required private bucket tikora-audio is missing; apply PR #303 migration first';
 end if;
 if exists(select 1 from storage.buckets where id='tikora-audio' and public=true) then
  raise exception 'Refusing to continue: tikora-audio must remain private';
 end if;
end $$;

drop policy if exists "authenticated users read active licensed audio" on storage.objects;
create policy "authenticated users read active licensed audio" on storage.objects
 for select to authenticated using(
  bucket_id='tikora-audio' and exists(
   select 1 from public.audio_assets a
   join public.audio_asset_versions v on v.id=a.current_version_id and v.asset_id=a.id
   join public.audio_asset_licences l on l.asset_id=a.id and l.version_id=v.id
   where a.storage_path=storage.objects.name and v.storage_path=storage.objects.name
    and v.sha256=a.sha256 and v.verification_status='verified' and v.verified_at is not null
    and a.is_active and a.availability_status='available' and a.verification_status='verified'
    and l.review_status='verified' and l.verified_at is not null
    and l.commercial_use_allowed and l.redistribution_allowed
  )
 );

comment on table public.audio_asset_categories is 'Canonical TIKORA audio taxonomy; IDs are stable API identifiers.';
comment on table public.audio_asset_versions is 'Append-only immutable audio object versions; replacements use new object paths.';
comment on table public.audio_asset_licences is 'Version-specific licence evidence and commercial redistribution review.';
comment on table public.audio_asset_attributions is 'Version-specific creator credit and attribution requirements.';
comment on table public.audio_asset_checksums is 'Unique SHA-256 records to prevent duplicate installations.';
comment on table public.audio_asset_download_events is 'Backend-written preview/download URL issuance and confirmed-download audit events.';
comment on table public.audio_asset_installations is 'Backend-managed installation status for each asset version and target.';
commit;
