-- Phase 15: audio security, privacy, rate limiting and malware-scan gating.
-- Apply after the Phase 14 audio management migration.
begin;

create table if not exists public.audio_api_rate_limits (
  actor_id uuid not null,
  action text not null check (action ~ '^[a-z0-9_]{2,40}$'),
  window_started_at timestamptz not null,
  request_count integer not null check (request_count > 0),
  primary key (actor_id, action, window_started_at)
);
create index if not exists audio_api_rate_limits_window_idx
  on public.audio_api_rate_limits(window_started_at);
alter table public.audio_api_rate_limits enable row level security;
revoke all on public.audio_api_rate_limits from public, anon, authenticated;
grant select, insert, update, delete on public.audio_api_rate_limits to service_role;

create or replace function public.consume_audio_rate_limit(
  p_actor_id uuid,
  p_action text,
  p_max_requests integer,
  p_window_seconds integer
) returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $function$
declare
  v_window_start timestamptz;
  v_count integer;
  v_retry integer;
begin
  if p_actor_id is null or p_action is null or p_action !~ '^[a-z0-9_]{2,40}$'
     or p_max_requests < 1 or p_max_requests > 10000
     or p_window_seconds < 1 or p_window_seconds > 86400 then
    raise exception 'Invalid audio rate-limit parameters' using errcode='22023';
  end if;
  v_window_start := to_timestamp(
    floor(extract(epoch from clock_timestamp()) / p_window_seconds) * p_window_seconds
  );
  insert into public.audio_api_rate_limits(actor_id, action, window_started_at, request_count)
  values (p_actor_id, p_action, v_window_start, 1)
  on conflict (actor_id, action, window_started_at)
  do update set request_count = public.audio_api_rate_limits.request_count + 1
  returning request_count into v_count;
  v_retry := greatest(1, ceil(extract(epoch from
    (v_window_start + make_interval(secs => p_window_seconds) - clock_timestamp())
  ))::integer);
  return jsonb_build_object('allowed', v_count <= p_max_requests,
                            'remaining', greatest(0, p_max_requests - v_count),
                            'retry_after_seconds', v_retry);
end;
$function$;
revoke all on function public.consume_audio_rate_limit(uuid,text,integer,integer) from public, anon, authenticated;
grant execute on function public.consume_audio_rate_limit(uuid,text,integer,integer) to service_role;

-- A clean malware-scan attestation is mandatory before a version can be activated
-- or delivered. Missing scanner configuration is explicitly recorded as not_scanned.
create table if not exists public.audio_asset_malware_scans (
  id uuid primary key default gen_random_uuid(),
  version_id uuid not null references public.audio_asset_versions(id) on delete restrict,
  sha256 text not null check (sha256 ~ '^[a-f0-9]{64}$'),
  status text not null check (status in ('clean','infected','error','not_scanned')),
  scanner_name text not null,
  report_sha256 text check (report_sha256 is null or report_sha256 ~ '^[a-f0-9]{64}$'),
  created_at timestamptz not null default now()
);
create index if not exists audio_asset_malware_scans_status_idx
  on public.audio_asset_malware_scans(status, created_at desc);
create index if not exists audio_asset_malware_scans_version_idx
  on public.audio_asset_malware_scans(version_id, sha256, status, created_at desc);
alter table public.audio_asset_malware_scans enable row level security;
revoke all on public.audio_asset_malware_scans from public, anon, authenticated;
grant select, insert on public.audio_asset_malware_scans to service_role;

create or replace function public.set_current_audio_asset_version(p_asset_id text,p_version_id uuid)
returns void
language plpgsql
security invoker
set search_path=pg_catalog,public
as $function$
declare
  v public.audio_asset_versions%rowtype;
  l public.audio_asset_licences%rowtype;
begin
  select * into v from public.audio_asset_versions
   where id=p_version_id and asset_id=p_asset_id for update;
  if not found or v.acquired_at is null or v.verification_status<>'verified' or v.verified_at is null then
    raise exception 'Audio version is missing or has not passed technical verification';
  end if;
  if not exists (
    select 1 from public.audio_asset_malware_scans s
    where s.version_id=v.id and s.sha256=v.sha256 and s.status='clean'
  ) then
    raise exception 'Audio version is blocked until a clean malware scan is recorded';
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
end;
$function$;
revoke all on function public.set_current_audio_asset_version(text,uuid) from public,anon,authenticated;
grant execute on function public.set_current_audio_asset_version(text,uuid) to service_role;

-- All authenticated reads of audio catalogue metadata, versions, licences and objects
-- are restricted to current active versions with a matching clean scan.

-- Security-definer predicate avoids recursive RLS when audio_assets and
-- audio_asset_versions policies refer to one another.
create or replace function public.is_clean_audio_asset_version(
  p_asset_id text,
  p_version_id uuid,
  p_sha256 text
) returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $function$
  select exists (
    select 1
    from public.audio_asset_versions v
    join public.audio_asset_malware_scans s
      on s.version_id = v.id and s.sha256 = v.sha256 and s.status = 'clean'
    where v.id = p_version_id
      and v.asset_id = p_asset_id
      and v.sha256 = p_sha256
      and v.verification_status = 'verified'
      and v.verified_at is not null
  );
$function$;
revoke all on function public.is_clean_audio_asset_version(text,uuid,text) from public, anon;
grant execute on function public.is_clean_audio_asset_version(text,uuid,text) to authenticated, service_role;

drop policy if exists "authenticated users read verified active audio assets" on public.audio_assets;
create policy "authenticated users read verified active audio assets"
  on public.audio_assets for select to authenticated
  using (
    is_active = true and availability_status = 'available'
    and verification_status = 'verified'
    and public.is_clean_audio_asset_version(id, current_version_id, sha256)
  );

drop policy if exists "authenticated users read categories of active audio" on public.audio_asset_category_links;
create policy "authenticated users read categories of active audio"
  on public.audio_asset_category_links for select to authenticated
  using (exists (
    select 1 from public.audio_assets a
    where a.id=asset_id and a.is_active and a.verification_status='verified'
      and a.availability_status='available'
      and public.is_clean_audio_asset_version(a.id, a.current_version_id, a.sha256)
  ));

drop policy if exists "authenticated users read current verified audio versions" on public.audio_asset_versions;
create policy "authenticated users read current verified audio versions"
  on public.audio_asset_versions for select to authenticated
  using (
    verification_status='verified'
    and public.is_clean_audio_asset_version(asset_id, id, sha256)
    and exists (
      select 1 from public.audio_assets a
      where a.id=asset_id and a.current_version_id=audio_asset_versions.id
        and a.is_active and a.availability_status='available'
    )
  );

drop policy if exists "authenticated users read licences for active audio" on public.audio_asset_licences;
create policy "authenticated users read licences for active audio"
  on public.audio_asset_licences for select to authenticated
  using (
    review_status='verified' and exists (
      select 1 from public.audio_assets a
      where a.id=asset_id and a.current_version_id=version_id
        and a.is_active and a.availability_status='available'
        and public.is_clean_audio_asset_version(a.id, a.current_version_id, a.sha256)
    )
  );

drop policy if exists "authenticated users read attribution for active audio" on public.audio_asset_attributions;
create policy "authenticated users read attribution for active audio"
  on public.audio_asset_attributions for select to authenticated
  using (
    exists (
      select 1 from public.audio_assets a
      where a.id=asset_id and a.current_version_id=version_id
        and a.is_active and a.availability_status='available'
        and public.is_clean_audio_asset_version(a.id, a.current_version_id, a.sha256)
    )
  );

do $function$
begin
  if not exists(select 1 from storage.buckets where id='tikora-audio') then
    raise exception 'Required tikora-audio bucket is missing';
  end if;
  if exists(select 1 from storage.buckets where id='tikora-audio' and public=true) then
    raise exception 'Refusing to continue: tikora-audio must remain private';
  end if;
end;
$function$;

update storage.buckets
set public=false, file_size_limit=26214400,
    allowed_mime_types=array['audio/mpeg','audio/mp3','audio/ogg','audio/wav','audio/x-wav','audio/flac','audio/mp4','audio/x-m4a','audio/aac']
where id='tikora-audio';

drop policy if exists "authenticated users read active licensed audio" on storage.objects;
create policy "authenticated users read active licensed audio"
  on storage.objects for select to authenticated
  using (
    bucket_id='tikora-audio' and exists (
      select 1 from public.audio_assets a
      join public.audio_asset_versions v on v.id=a.current_version_id and v.asset_id=a.id
      join public.audio_asset_licences l on l.asset_id=a.id and l.version_id=v.id
      where a.storage_path=storage.objects.name and v.storage_path=storage.objects.name
        and public.is_clean_audio_asset_version(a.id, v.id, v.sha256)
        and v.sha256=a.sha256 and v.verification_status='verified' and v.verified_at is not null
        and a.is_active and a.availability_status='available' and a.verification_status='verified'
        and l.review_status='verified' and l.verified_at is not null
        and l.commercial_use_allowed and l.redistribution_allowed
    )
  );

comment on table public.audio_api_rate_limits is 'Per-authenticated-user fixed-window audio API rate-limit counters; no IP headers are trusted.';
comment on table public.audio_asset_malware_scans is 'Service-role-only malware scan attestations keyed to immutable version SHA-256; only clean scans permit activation and delivery.';
commit;
