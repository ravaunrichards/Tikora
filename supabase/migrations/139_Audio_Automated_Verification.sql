-- Phase 16: reproducible physical-file verification and explicit lifecycle states.
begin;
alter table public.audio_asset_versions add column if not exists lifecycle_status text not null default 'discovered'
 check(lifecycle_status in ('discovered','licence_pending','licence_approved','acquired','validated','catalogued','installed','playback_tested','production_integrated')),
 add column if not exists last_verification_run_id uuid,
 add column if not exists last_verification_at timestamptz;
create index if not exists audio_asset_versions_lifecycle_idx on public.audio_asset_versions(lifecycle_status,acquired_at);
create table if not exists public.audio_asset_verification_runs(
 id uuid primary key default gen_random_uuid(),
 trigger_source text not null check(trigger_source in ('manual','scheduled','ci_self_test')),
 status text not null default 'running' check(status in ('running','passed','failed','partial')),
 started_at timestamptz not null default now(), completed_at timestamptz,
 assets_examined integer not null default 0 check(assets_examined>=0),
 assets_passed integer not null default 0 check(assets_passed>=0),
 assets_failed integer not null default 0 check(assets_failed>=0),
 report jsonb not null default '{}'::jsonb, created_at timestamptz not null default now(),
 check(assets_passed+assets_failed<=assets_examined)
);
create index if not exists audio_asset_verification_runs_started_idx on public.audio_asset_verification_runs(started_at desc);
create table if not exists public.audio_asset_verification_checks(
 id uuid primary key default gen_random_uuid(),
 run_id uuid not null references public.audio_asset_verification_runs(id) on delete cascade,
 version_id uuid not null references public.audio_asset_versions(id) on delete restrict,
 check_name text not null check(check_name in ('file_exists','file_readable','format','duration','sample_rate','channels','playback_decode','sha256','metadata','licence','storage_accessibility','intended_integration','production_event_integration')),
 passed boolean not null, observed jsonb not null default '{}'::jsonb, error_code text,
 created_at timestamptz not null default now(), unique(run_id,version_id,check_name)
);
create index if not exists audio_asset_verification_checks_version_idx on public.audio_asset_verification_checks(version_id,created_at desc);
create index if not exists audio_asset_verification_checks_run_idx on public.audio_asset_verification_checks(run_id,passed);
alter table public.audio_asset_verification_runs enable row level security;
alter table public.audio_asset_verification_checks enable row level security;
revoke all on public.audio_asset_verification_runs from public,anon,authenticated;
revoke all on public.audio_asset_verification_checks from public,anon,authenticated;
grant select,insert,update on public.audio_asset_verification_runs to service_role;
grant select,insert on public.audio_asset_verification_checks to service_role;
update public.audio_asset_versions v set lifecycle_status=case
 when exists(select 1 from public.audio_asset_licences l where l.version_id=v.id and l.review_status='verified' and l.commercial_use_allowed and l.redistribution_allowed and l.verified_at is not null) and v.acquired_at is not null then 'acquired'
 when exists(select 1 from public.audio_asset_licences l where l.version_id=v.id and l.review_status='verified' and l.commercial_use_allowed and l.redistribution_allowed and l.verified_at is not null) then 'licence_approved'
 when exists(select 1 from public.audio_asset_licences l where l.version_id=v.id and l.review_status='pending') then 'licence_pending'
 when v.acquired_at is not null then 'acquired' else 'discovered' end;
create or replace function public.advance_audio_asset_lifecycle(p_version_id uuid,p_state text,p_run_id uuid default null)
returns void language plpgsql security invoker set search_path=pg_catalog,public as $function$
declare v public.audio_asset_versions%rowtype; r public.audio_asset_verification_runs%rowtype;
begin
 select * into v from public.audio_asset_versions where id=p_version_id for update;
 if not found then raise exception 'Audio version not found'; end if;
 if p_state not in ('discovered','licence_pending','licence_approved','acquired','validated','catalogued','installed','playback_tested','production_integrated') then raise exception 'Invalid lifecycle state'; end if;
 if p_state='licence_pending' and not exists(select 1 from public.audio_asset_licences where version_id=v.id) then raise exception 'Licence record has not been discovered'; end if;
 if p_state='licence_approved' and not exists(select 1 from public.audio_asset_licences where version_id=v.id and review_status='verified' and verified_at is not null and commercial_use_allowed and redistribution_allowed) then raise exception 'Commercial redistribution licence is not approved'; end if;
 if p_state in ('acquired','validated','catalogued','installed','playback_tested','production_integrated') and v.acquired_at is null then raise exception 'Audio bytes have not been acquired'; end if;
 if p_state in ('validated','catalogued','installed','playback_tested','production_integrated') then
  if p_run_id is null then raise exception 'A verification run is required'; end if;
  select * into r from public.audio_asset_verification_runs where id=p_run_id and status in ('running','passed');
  if not found then raise exception 'Verification run does not exist or is not eligible'; end if;
  if exists(select 1 from unnest(array['file_exists','file_readable','format','duration','sample_rate','channels','playback_decode','sha256','metadata','licence','storage_accessibility','intended_integration']) required(name)
    where not exists(select 1 from public.audio_asset_verification_checks c where c.run_id=p_run_id and c.version_id=v.id and c.check_name=required.name and c.passed)) then
   raise exception 'Required physical-file, licence, storage or integration checks have not all passed';
  end if;
 end if;
 if p_state in ('catalogued','installed','playback_tested','production_integrated') and not exists(select 1 from public.audio_asset_category_links where asset_id=v.asset_id) then raise exception 'Audio asset has no catalogue category'; end if;
 if p_state in ('installed','playback_tested','production_integrated') and not exists(select 1 from public.audio_asset_installations where version_id=v.id and status='installed') then raise exception 'No successful platform installation record exists'; end if;
 if p_state in ('playback_tested','production_integrated') and not exists(select 1 from public.audio_asset_verification_checks where run_id=p_run_id and version_id=v.id and check_name='playback_decode' and passed) then raise exception 'Audio decode test has not passed'; end if;
 if p_state='production_integrated' and not exists(select 1 from public.audio_asset_verification_checks where run_id=p_run_id and version_id=v.id and check_name='production_event_integration' and passed) then raise exception 'Production event integration has not been independently verified'; end if;
 update public.audio_asset_versions set lifecycle_status=p_state,last_verification_run_id=coalesce(p_run_id,last_verification_run_id),last_verification_at=case when p_run_id is null then last_verification_at else now() end where id=p_version_id;
end;$function$;
revoke all on function public.advance_audio_asset_lifecycle(uuid,text,uuid) from public,anon,authenticated;
grant execute on function public.advance_audio_asset_lifecycle(uuid,text,uuid) to service_role;
comment on column public.audio_asset_versions.lifecycle_status is 'Evidence-gated acquisition lifecycle; validated states require passing persisted physical-file checks.';
comment on table public.audio_asset_verification_checks is 'Per-asset verification evidence. Playback proof requires a complete FFmpeg decode, not an HTTP response.';
commit;