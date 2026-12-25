-- TIKORA global migration 208: GameWave Admin Centre controls
-- Native Supabase version: 20261225053100
-- Persisted, administrator-managed availability and maintenance controls for GameWave.

begin;

create table if not exists public.tikora_feature_controls (
  feature_key text primary key check (feature_key in ('gamewave')),
  is_enabled boolean not null default true,
  maintenance_mode boolean not null default false,
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);

insert into public.tikora_feature_controls (feature_key, is_enabled, maintenance_mode)
values ('gamewave', true, false)
on conflict (feature_key) do nothing;

alter table public.tikora_feature_controls enable row level security;
drop policy if exists "feature controls are publicly readable" on public.tikora_feature_controls;
create policy "feature controls are publicly readable"
  on public.tikora_feature_controls
  for select
  using (true);

revoke all on table public.tikora_feature_controls from public, anon, authenticated;
grant select on table public.tikora_feature_controls to anon, authenticated;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'tikora_feature_controls'
  ) then
    alter publication supabase_realtime add table public.tikora_feature_controls;
  end if;
end;
$$;

create or replace function public.admin_get_feature_controls()
returns table (
  feature_key text,
  is_enabled boolean,
  maintenance_mode boolean,
  updated_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
set row_security = off
as $$
begin
  perform public.require_tikora_admin();
  return query
    select controls.feature_key, controls.is_enabled, controls.maintenance_mode, controls.updated_at
    from public.tikora_feature_controls controls
    order by controls.feature_key;
end;
$$;

revoke all on function public.admin_get_feature_controls() from public, anon;
grant execute on function public.admin_get_feature_controls() to authenticated;

create or replace function public.admin_set_feature_control(
  p_feature_key text,
  p_is_enabled boolean,
  p_maintenance_mode boolean
)
returns boolean
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
begin
  perform public.require_tikora_admin();
  if p_feature_key is distinct from 'gamewave' or p_is_enabled is null or p_maintenance_mode is null then
    raise exception 'Invalid feature control request' using errcode = '22023';
  end if;

  insert into public.tikora_feature_controls (
    feature_key, is_enabled, maintenance_mode, updated_by, updated_at
  )
  values (p_feature_key, p_is_enabled, p_maintenance_mode, auth.uid(), now())
  on conflict (feature_key) do update
    set is_enabled = excluded.is_enabled,
        maintenance_mode = excluded.maintenance_mode,
        updated_by = auth.uid(),
        updated_at = now();

  insert into public.tikora_admin_audit_log (actor_user_id, action, details)
  values (
    auth.uid(),
    'feature_control.updated',
    jsonb_build_object(
      'feature_key', p_feature_key,
      'is_enabled', p_is_enabled,
      'maintenance_mode', p_maintenance_mode
    )
  );

  return true;
end;
$$;

revoke all on function public.admin_set_feature_control(text, boolean, boolean) from public, anon;
grant execute on function public.admin_set_feature_control(text, boolean, boolean) to authenticated;

commit;
