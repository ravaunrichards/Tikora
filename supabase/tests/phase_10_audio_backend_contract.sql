-- Phase 10 database/API contract checks.
-- Run only after PR #303 and PR #309 migrations are applied to a disposable test project.
begin;
do $$
declare
  v_count integer;
begin
  select count(*) into v_count from public.audio_asset_categories where is_enabled;
  if v_count <> 17 then raise exception 'Expected 17 enabled audio categories, found %', v_count; end if;
  if not exists (select 1 from storage.buckets where id='tikora-audio' and public=false) then
    raise exception 'tikora-audio must exist and remain private';
  end if;
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='is_tikora_admin') then
    raise exception 'Existing Tikora admin authorization function is required';
  end if;
  if has_table_privilege('authenticated','public.audio_asset_versions','INSERT') then
    raise exception 'Authenticated users must not insert audio versions directly';
  end if;
  if has_table_privilege('authenticated','public.audio_asset_licences','UPDATE') then
    raise exception 'Authenticated users must not update licence reviews directly';
  end if;
  if has_table_privilege('authenticated','public.audio_asset_upload_sessions','SELECT') then
    raise exception 'Authenticated users must not read administrator upload sessions';
  end if;
  if has_function_privilege('authenticated','public.register_audio_asset_upload(jsonb)','EXECUTE') then
    raise exception 'Authenticated users must not call the privileged upload registration function';
  end if;
end $$;
rollback;
