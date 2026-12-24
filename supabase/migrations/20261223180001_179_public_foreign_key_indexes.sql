-- Phase 15: cover all currently unindexed public-schema foreign keys.
-- Existing indexes are retained; no unused indexes are dropped.
begin;

create index if not exists idx_admin_direct_gift_events_gift_id_fk on public.admin_direct_gift_events (gift_id);
create index if not exists idx_audio_asset_attributions_version_id_fk on public.audio_asset_attributions (version_id);
create index if not exists idx_audio_asset_category_links_category_id_fk on public.audio_asset_category_links (category_id);
create index if not exists idx_audio_asset_download_events_version_id_fk on public.audio_asset_download_events (version_id);
create index if not exists idx_audio_asset_installations_health_checked_by_fk on public.audio_asset_installations (health_checked_by);
create index if not exists idx_audio_asset_installations_installed_by_fk on public.audio_asset_installations (installed_by);
create index if not exists idx_audio_asset_installations_version_id_fk on public.audio_asset_installations (version_id);
create index if not exists idx_audio_asset_integrity_checks_checked_by_fk on public.audio_asset_integrity_checks (checked_by);
create index if not exists idx_audio_asset_licences_reviewed_by_fk on public.audio_asset_licences (reviewed_by);
create index if not exists idx_audio_asset_licences_version_id_fk on public.audio_asset_licences (version_id);
create index if not exists idx_audio_asset_preferences_asset_id_fk on public.audio_asset_preferences (asset_id);
create index if not exists idx_audio_asset_preferences_category_fk on public.audio_asset_preferences (category);
create index if not exists idx_audio_asset_upload_sessions_created_by_fk on public.audio_asset_upload_sessions (created_by);
create index if not exists idx_audio_asset_versions_created_by_fk on public.audio_asset_versions (created_by);
create index if not exists idx_audio_asset_versions_parent_version_id_fk on public.audio_asset_versions (parent_version_id);
create index if not exists idx_audio_assets_current_version_id_id_fk on public.audio_assets (current_version_id, id);
create index if not exists idx_live_reward_drops_creator_id_fk on public.live_reward_drops (creator_id);
create index if not exists idx_live_reward_entries_user_id_fk on public.live_reward_entries (user_id);
create index if not exists idx_payment_merchant_settings_updated_by_fk on public.payment_merchant_settings (updated_by);
create index if not exists idx_short_drama_episodes_creator_id_fk on public.short_drama_episodes (creator_id);
create index if not exists idx_tikora_live_diagnostic_events_actor_id_fk on public.tikora_live_diagnostic_events (actor_id);
create index if not exists idx_tikora_live_diagnostic_events_room_id_fk on public.tikora_live_diagnostic_events (room_id);
create index if not exists idx_tikora_system_diagnostic_runs_initiated_by_fk on public.tikora_system_diagnostic_runs (initiated_by);
create index if not exists idx_tikora_system_incidents_last_run_id_fk on public.tikora_system_incidents (last_run_id);
create index if not exists idx_tikora_system_repair_events_actor_id_fk on public.tikora_system_repair_events (actor_id);
create index if not exists idx_tikora_system_repair_plans_approved_by_fk on public.tikora_system_repair_plans (approved_by);
create index if not exists idx_tikora_system_repair_plans_proposed_by_fk on public.tikora_system_repair_plans (proposed_by);
create index if not exists idx_tikora_system_repair_plans_run_id_fk on public.tikora_system_repair_plans (run_id);

-- Cover any additional foreign keys introduced by earlier feature migrations on this branch.
-- This keeps the migration correct when the branch contains newer tables than production.
do $index_missing_foreign_keys$
declare
  v_fk record;
  v_index_name text;
begin
  for v_fk in
    select
      n.nspname as schema_name,
      t.relname as table_name,
      c.conname as constraint_name,
      string_agg(format('%I', a.attname), ', ' order by k.ordinality) as columns_sql
    from pg_constraint c
    join pg_class t on t.oid = c.conrelid
    join pg_namespace n on n.oid = t.relnamespace
    join lateral unnest(c.conkey) with ordinality as k(attnum, ordinality) on true
    join pg_attribute a on a.attrelid = c.conrelid and a.attnum = k.attnum
    where c.contype = 'f'
      and n.nspname = 'public'
      and not exists (
        select 1
        from pg_index i
        where i.indrelid = c.conrelid
          and i.indisvalid
          and i.indisready
          and i.indpred is null
          and i.indexprs is null
          and i.indnkeyatts >= cardinality(c.conkey)
          and not exists (
            select 1
            from unnest(c.conkey) with ordinality as fk(attnum, ordinality)
            where i.indkey[fk.ordinality - 1] is distinct from fk.attnum
          )
      )
    group by n.nspname, t.relname, c.conname
  loop
    v_index_name := left('idx_' || v_fk.table_name || '_' || v_fk.constraint_name, 54)
      || '_' || substr(md5(v_fk.schema_name || '.' || v_fk.table_name || '.' || v_fk.constraint_name), 1, 8);
    execute format(
      'create index if not exists %I on %I.%I (%s)',
      v_index_name,
      v_fk.schema_name,
      v_fk.table_name,
      v_fk.columns_sql
    );
  end loop;
end;
$index_missing_foreign_keys$;

do $verification$
declare
  v_unindexed_public_fk_count integer;
begin
  select count(*) into v_unindexed_public_fk_count
  from pg_constraint c
  join pg_namespace n on n.oid = c.connamespace
  where c.contype = 'f'
    and n.nspname = 'public'
    and not exists (
      select 1
      from pg_index i
      where i.indrelid = c.conrelid
        and i.indisvalid
        and i.indisready
        and i.indpred is null
        and i.indexprs is null
        and i.indnkeyatts >= cardinality(c.conkey)
        and not exists (
          select 1
          from unnest(c.conkey) with ordinality as fk(attnum, ordinality)
          where i.indkey[fk.ordinality - 1] is distinct from fk.attnum
        )
    );

  if v_unindexed_public_fk_count > 0 then
    raise exception 'Phase 15 performance regression: % public foreign keys still lack a covering index', v_unindexed_public_fk_count;
  end if;
end;
$verification$;

commit;
