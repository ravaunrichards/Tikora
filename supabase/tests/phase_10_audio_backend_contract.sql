-- pgTAP database/API contract checks for the audio backend.
-- Run only after the audio storage and backend migrations are applied to a disposable project.
begin;
select plan(7);

select ok(
  (select count(*) = 17 from public.audio_asset_categories where is_enabled),
  'all 17 audio categories are enabled'
);
select ok(
  exists (select 1 from storage.buckets where id = 'tikora-audio' and public = false),
  'tikora-audio exists and remains private'
);
select ok(
  exists (
    select 1 from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'is_tikora_admin'
  ),
  'the existing Tikora administrator authorization function exists'
);
select ok(
  not has_table_privilege('authenticated', 'public.audio_asset_versions', 'INSERT'),
  'authenticated users cannot insert audio versions directly'
);
select ok(
  not has_table_privilege('authenticated', 'public.audio_asset_licences', 'UPDATE'),
  'authenticated users cannot update licence reviews directly'
);
select ok(
  not has_table_privilege('authenticated', 'public.audio_asset_upload_sessions', 'SELECT'),
  'authenticated users cannot read administrator upload sessions'
);
select ok(
  not has_function_privilege('authenticated', 'public.register_audio_asset_upload(jsonb)', 'EXECUTE'),
  'authenticated users cannot call the privileged upload registration function'
);

select * from finish();
rollback;
