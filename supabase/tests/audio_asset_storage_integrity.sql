-- pgTAP checks for Phase 9 audio storage integrity. Run after Phase 3 and Phase 9
-- migrations on a disposable project; no destructive fixtures are created here.
begin;
select plan(7);

select ok(
  (select count(*) = 17 from public.audio_asset_categories),
  'the audio catalogue contains exactly 17 categories'
);
select ok(
  (select relrowsecurity from pg_class where oid = 'public.audio_asset_categories'::regclass),
  'RLS is enabled on audio_asset_categories'
);
select ok(
  (select relrowsecurity from pg_class where oid = 'public.audio_asset_versions'::regclass),
  'RLS is enabled on audio_asset_versions'
);
select ok(
  (select relrowsecurity from pg_class where oid = 'public.audio_asset_download_events'::regclass),
  'RLS is enabled on audio_asset_download_events'
);
select ok(
  (select public = false from storage.buckets where id = 'tikora-audio'),
  'tikora-audio exists and is private'
);
select ok(
  not exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects'
      and roles @> array['authenticated']::name[]
      and cmd in ('INSERT', 'UPDATE', 'DELETE')
      and coalesce(with_check, qual, '') like '%tikora-audio%'
  ),
  'authenticated users have no write or delete policy on tikora-audio'
);
select ok(
  not has_function_privilege('authenticated', 'public.set_current_audio_asset_version(text,uuid)', 'EXECUTE'),
  'authenticated users cannot execute set_current_audio_asset_version'
);

select * from finish();
rollback;
-- Upload, signed retrieval, cross-user access and hash consistency require an actual fixture;
-- see docs/audio/PHASE_9_DATABASE_STORAGE.md. Do not run destructive tests on production.
