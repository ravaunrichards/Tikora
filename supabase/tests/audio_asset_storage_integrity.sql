-- Read-only SQL smoke checks. Run after Phase 3 and Phase 9 migrations on a disposable project.
do $$
declare n integer; is_public boolean;
begin
 select count(*) into n from public.audio_asset_categories;
 if n<>17 then raise exception 'Expected 17 audio categories; got %',n; end if;
 if not (select relrowsecurity from pg_class where oid='public.audio_asset_categories'::regclass) then raise exception 'RLS disabled on audio_asset_categories'; end if;
 if not (select relrowsecurity from pg_class where oid='public.audio_asset_versions'::regclass) then raise exception 'RLS disabled on audio_asset_versions'; end if;
 if not (select relrowsecurity from pg_class where oid='public.audio_asset_download_events'::regclass) then raise exception 'RLS disabled on audio_asset_download_events'; end if;
 select public into is_public from storage.buckets where id='tikora-audio';
 if is_public is distinct from false then raise exception 'tikora-audio must exist and be private'; end if;
 if exists(select 1 from pg_policies where schemaname='storage' and tablename='objects'
  and roles @> array['authenticated']::name[] and cmd in ('INSERT','UPDATE','DELETE')
  and coalesce(with_check,qual,'') like '%tikora-audio%') then
  raise exception 'Authenticated users must not have write/delete policies on tikora-audio';
 end if;
 if has_function_privilege('authenticated','public.set_current_audio_asset_version(text,uuid)','EXECUTE') then
  raise exception 'Authenticated role must not execute set_current_audio_asset_version';
 end if;
end $$;
-- Upload, signed retrieval, cross-user access and hash consistency require an actual fixture;
-- see docs/audio/PHASE_9_DATABASE_STORAGE.md. Do not run destructive tests on production.
