-- Phase 10: atomic, service-role-only registration for verified-byte uploads.
-- Depends on Phase 3 audio catalogue and Phase 9 immutable version/licence schema.
begin;

create table if not exists public.audio_asset_upload_sessions (
  upload_id uuid primary key,
  asset_id text not null,
  version_number integer not null check(version_number > 0),
  object_path text not null unique,
  mime_type text not null,
  created_by uuid not null references public.profiles(id) on delete restrict,
  expires_at timestamptz not null,
  completed_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.audio_asset_upload_sessions enable row level security;
-- The RPC runs as the service_role invoker; explicitly grant only the required catalogue writes.
grant select, insert, update on public.audio_assets to service_role;
revoke all on public.audio_asset_upload_sessions from public, anon, authenticated;
grant all on public.audio_asset_upload_sessions to service_role;

create or replace function public.register_audio_asset_upload(p_payload jsonb)
returns jsonb
language plpgsql
security invoker
set search_path = pg_catalog, public
as $function$
declare
  v_asset_id text := p_payload->>'assetId';
  v_version_number integer := (p_payload->>'versionNumber')::integer;
  v_categories text[];
  v_tags text[];
  v_parent_version_id uuid;
  v_version_id uuid;
  v_existing boolean;
  v_session public.audio_asset_upload_sessions%rowtype;
  v_category_count integer;
begin
  if v_asset_id is null or v_asset_id !~* '^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
     or v_version_number is null or v_version_number < 1 then
    raise exception 'Invalid asset or version identifier' using errcode='22023';
  end if;
  if coalesce(p_payload->>'path','') !~ ('^assets/' || v_asset_id || '/[0-9a-f-]{36}\.audio$')
     or coalesce(p_payload->>'sha256','') !~ '^[a-f0-9]{64}$'
     or (p_payload->>'fileSizeBytes')::bigint <= 0
     or (p_payload->>'fileSizeBytes')::bigint > 26214400 then
    raise exception 'Invalid uploaded object metadata' using errcode='22023';
  end if;

  select * into v_session from public.audio_asset_upload_sessions
   where upload_id=(p_payload->>'uploadId')::uuid
     and asset_id=v_asset_id and version_number=v_version_number
     and object_path=p_payload->>'path' and mime_type=p_payload->>'mimeType'
     and created_by=(p_payload->>'createdBy')::uuid
     and completed_at is null and expires_at > now()
   for update;
  if not found then raise exception 'Upload session is invalid, expired, already completed or belongs to another administrator' using errcode='42501'; end if;

  select coalesce(array_agg(value), '{}') into v_categories
  from jsonb_array_elements_text(coalesce(p_payload->'categories','[]'::jsonb)) as c(value);
  select coalesce(array_agg(value), '{}') into v_tags
  from jsonb_array_elements_text(coalesce(p_payload->'tags','[]'::jsonb)) as t(value);
  if cardinality(v_categories) < 1 or cardinality(v_categories) > 10 then
    raise exception 'One to ten categories are required' using errcode='22023';
  end if;
  select count(*) into v_category_count from public.audio_asset_categories
   where category_id = any(v_categories) and is_enabled;
  if v_category_count <> cardinality(v_categories) then
    raise exception 'Unknown, duplicate or disabled audio category' using errcode='22023';
  end if;

  select exists(select 1 from public.audio_assets where id=v_asset_id) into v_existing;
  if (v_version_number = 1 and v_existing) or (v_version_number > 1 and not v_existing) then
    raise exception 'Asset/version state mismatch' using errcode='23505';
  end if;

  if not v_existing then
    insert into public.audio_assets(
      id,title,description,original_filename,source_name,source_page_url,download_page_url,
      storage_path,mime_type,file_size_bytes,duration_ms,sample_rate_hz,channels,sha256,
      categories,tags,licence_name,licence_version,licence_url,attribution_text,copyright_owner,
      commercial_use_allowed,redistribution_allowed,modification_allowed,attribution_required,
      verification_status,is_active
    ) values (
      v_asset_id,p_payload->>'title',coalesce(p_payload->>'description',''),
      p_payload->>'originalFilename',p_payload->>'sourceName',p_payload->>'sourcePageUrl',
      p_payload->>'downloadPageUrl',p_payload->>'path',p_payload->>'mimeType',
      (p_payload->>'fileSizeBytes')::bigint,(p_payload->>'durationMs')::integer,
      (p_payload->>'sampleRateHz')::integer,(p_payload->>'channels')::smallint,
      p_payload->>'sha256',v_categories,v_tags,p_payload->>'licenceName',
      nullif(p_payload->>'licenceVersion',''),p_payload->>'licenceUrl',
      nullif(p_payload->>'attributionText',''),nullif(p_payload->>'copyrightOwner',''),
      coalesce((p_payload->>'commercialUseAllowed')::boolean,false),
      coalesce((p_payload->>'redistributionAllowed')::boolean,false),
      coalesce((p_payload->>'modificationAllowed')::boolean,false),
      coalesce((p_payload->>'attributionRequired')::boolean,true),'pending',false
    );
  end if;

  select id into v_parent_version_id from public.audio_asset_versions
   where asset_id=v_asset_id order by version_number desc limit 1;
  insert into public.audio_asset_versions(
    asset_id,version_number,storage_path,original_filename,mime_type,file_size_bytes,
    duration_ms,sample_rate_hz,channels,sha256,verification_status,acquired_at,
    parent_version_id,created_by
  ) values (
    v_asset_id,v_version_number,p_payload->>'path',p_payload->>'originalFilename',
    p_payload->>'mimeType',(p_payload->>'fileSizeBytes')::bigint,
    (p_payload->>'durationMs')::integer,(p_payload->>'sampleRateHz')::integer,
    (p_payload->>'channels')::smallint,p_payload->>'sha256','pending',now(),
    v_parent_version_id,(p_payload->>'createdBy')::uuid
  ) returning id into v_version_id;

  insert into public.audio_asset_checksums(version_id,digest,verified_at)
   values(v_version_id,p_payload->>'sha256',now());
  insert into public.audio_asset_licences(
    asset_id,version_id,licence_name,licence_version,licence_url,
    commercial_use_allowed,redistribution_allowed,modification_allowed,
    attribution_required,attribution_text,copyright_owner,review_status
  ) values (
    v_asset_id,v_version_id,p_payload->>'licenceName',
    nullif(p_payload->>'licenceVersion',''),p_payload->>'licenceUrl',
    coalesce((p_payload->>'commercialUseAllowed')::boolean,false),
    coalesce((p_payload->>'redistributionAllowed')::boolean,false),
    coalesce((p_payload->>'modificationAllowed')::boolean,false),
    coalesce((p_payload->>'attributionRequired')::boolean,true),
    nullif(p_payload->>'attributionText',''),nullif(p_payload->>'copyrightOwner',''),'pending'
  );
  insert into public.audio_asset_category_links(asset_id,category_id)
   select v_asset_id, unnest(v_categories) on conflict(asset_id,category_id) do nothing;
  if nullif(p_payload->>'attributionText','') is not null or nullif(p_payload->>'copyrightOwner','') is not null then
    insert into public.audio_asset_attributions(
      asset_id,version_id,creator_name,asset_title,source_url,licence_name,licence_url,required_credit
    ) values (
      v_asset_id,v_version_id,nullif(p_payload->>'copyrightOwner',''),p_payload->>'title',
      p_payload->>'sourcePageUrl',p_payload->>'licenceName',p_payload->>'licenceUrl',
      nullif(p_payload->>'attributionText','')
    );
  end if;
  update public.audio_asset_upload_sessions set completed_at=now() where upload_id=v_session.upload_id;
  return jsonb_build_object('asset_id',v_asset_id,'version_id',v_version_id,'version_number',v_version_number);
end;
$function$;

revoke all on function public.register_audio_asset_upload(jsonb) from public, anon, authenticated;
grant execute on function public.register_audio_asset_upload(jsonb) to service_role;

comment on table public.audio_asset_upload_sessions is 'Short-lived, single-use administrator upload sessions; only service-role code can read or write them.';
comment on function public.register_audio_asset_upload(jsonb) is
  'Atomically registers an admin-uploaded audio object as pending; it never verifies or activates the asset.';

commit;
