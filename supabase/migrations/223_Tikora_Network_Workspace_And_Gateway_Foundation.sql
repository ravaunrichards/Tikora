begin;
create schema if not exists tikora_network_private;
revoke all on schema tikora_network_private from public, anon;
grant usage on schema tikora_network_private to authenticated, service_role;

create table public.tikora_network_workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 3 and 80),
  created_by uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index tikora_network_workspaces_creator_name_unique
  on public.tikora_network_workspaces(created_by, lower(btrim(name)));
create index tikora_network_workspaces_created_by_idx
  on public.tikora_network_workspaces(created_by, created_at desc);

create table public.tikora_network_workspace_members (
  workspace_id uuid not null references public.tikora_network_workspaces(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'viewer' check (role in ('owner','admin','operator','viewer')),
  status text not null default 'active' check (status in ('active','invited','suspended')),
  invited_by uuid references public.profiles(id) on delete set null,
  joined_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (workspace_id, user_id),
  check (status <> 'active' or joined_at is not null)
);
create index tikora_network_workspace_members_user_status_idx
  on public.tikora_network_workspace_members(user_id, status, workspace_id);

create table public.tikora_network_gateways (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.tikora_network_workspaces(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 100),
  public_key_fingerprint text check (
    public_key_fingerprint is null or public_key_fingerprint ~ '^[a-f0-9]{64}$'
  ),
  operating_system text,
  agent_version text,
  status text not null default 'pending' check (status in ('pending','active','offline','revoked')),
  capabilities jsonb not null default '{}'::jsonb check (jsonb_typeof(capabilities) = 'object'),
  paired_at timestamptz,
  last_seen_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (workspace_id, id)
);
create unique index tikora_network_gateways_fingerprint_unique
  on public.tikora_network_gateways(public_key_fingerprint)
  where public_key_fingerprint is not null;
create index tikora_network_gateways_workspace_status_idx
  on public.tikora_network_gateways(workspace_id, status, created_at desc);

create table public.tikora_network_devices (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  gateway_id uuid not null,
  device_key text not null check (char_length(btrim(device_key)) between 1 and 180),
  name text,
  hostname text,
  mac_address text check (mac_address is null or mac_address ~* '^([0-9a-f]{2}:){5}[0-9a-f]{2}$'),
  ipv4 inet,
  ipv6 inet,
  connection_type text not null default 'unknown'
    check (connection_type in ('ethernet','wifi','mesh','vpn','unknown')),
  is_online boolean not null default false,
  metadata jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata) = 'object'),
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (gateway_id, device_key),
  unique (workspace_id, id),
  foreign key (workspace_id, gateway_id)
    references public.tikora_network_gateways(workspace_id, id) on delete cascade
);
create index tikora_network_devices_workspace_last_seen_idx
  on public.tikora_network_devices(workspace_id, last_seen_at desc);
create index tikora_network_devices_gateway_online_idx
  on public.tikora_network_devices(gateway_id, is_online, last_seen_at desc);

create table public.tikora_network_telemetry (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  gateway_id uuid not null,
  captured_at timestamptz not null,
  payload jsonb not null check (jsonb_typeof(payload) = 'object'),
  created_at timestamptz not null default now(),
  foreign key (workspace_id, gateway_id)
    references public.tikora_network_gateways(workspace_id, id) on delete cascade
);
create index tikora_network_telemetry_gateway_time_idx
  on public.tikora_network_telemetry(gateway_id, captured_at desc);
create index tikora_network_telemetry_workspace_time_idx
  on public.tikora_network_telemetry(workspace_id, captured_at desc);

create table public.tikora_network_config_jobs (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  gateway_id uuid not null,
  requested_by uuid references public.profiles(id) on delete set null,
  operation_key text not null check (operation_key ~ '^[a-z][a-z0-9_.-]{1,79}$'),
  idempotency_key text not null check (char_length(btrim(idempotency_key)) between 12 and 180),
  request_payload jsonb not null check (jsonb_typeof(request_payload) = 'object'),
  preview_payload jsonb check (preview_payload is null or jsonb_typeof(preview_payload) = 'object'),
  outcome_payload jsonb check (outcome_payload is null or jsonb_typeof(outcome_payload) = 'object'),
  status text not null default 'queued'
    check (status in ('queued','previewed','approved','running','succeeded','failed','cancelled','rolled_back')),
  approved_by uuid references public.profiles(id) on delete set null,
  approved_at timestamptz,
  started_at timestamptz,
  completed_at timestamptz,
  error_code text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (gateway_id, idempotency_key),
  foreign key (workspace_id, gateway_id)
    references public.tikora_network_gateways(workspace_id, id) on delete cascade
);
create index tikora_network_config_jobs_workspace_recent_idx
  on public.tikora_network_config_jobs(workspace_id, created_at desc);
create index tikora_network_config_jobs_gateway_status_idx
  on public.tikora_network_config_jobs(gateway_id, status, created_at desc);

create table public.tikora_network_audit_events (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.tikora_network_workspaces(id) on delete cascade,
  actor_user_id uuid references public.profiles(id) on delete set null,
  gateway_id uuid,
  event_key text not null check (event_key ~ '^[a-z][a-z0-9_.-]{1,99}$'),
  target_type text,
  target_id text,
  details jsonb not null default '{}'::jsonb check (jsonb_typeof(details) = 'object'),
  created_at timestamptz not null default now()
);
create index tikora_network_audit_workspace_recent_idx
  on public.tikora_network_audit_events(workspace_id, created_at desc);
create index tikora_network_audit_gateway_recent_idx
  on public.tikora_network_audit_events(gateway_id, created_at desc)
  where gateway_id is not null;

create or replace function tikora_network_private.tikora_network_has_workspace_role(
  p_workspace_id uuid, p_allowed_roles text[]
)
returns boolean language sql stable security definer
set search_path = '' set row_security = off
as $network_member$
  select auth.uid() is not null and exists (
    select 1 from public.tikora_network_workspace_members m
    where m.workspace_id = p_workspace_id
      and m.user_id = (select auth.uid())
      and m.status = 'active'
      and m.role = any(coalesce(p_allowed_roles, array[]::text[]))
  );
$network_member$;
revoke all on function tikora_network_private.tikora_network_has_workspace_role(uuid, text[]) from public, anon;
grant execute on function tikora_network_private.tikora_network_has_workspace_role(uuid, text[]) to authenticated;

create or replace function public.tikora_network_create_workspace(p_name text)
returns uuid language plpgsql security definer
set search_path = '' set row_security = off
as $create_network_workspace$
declare
  v_user_id uuid := auth.uid();
  v_workspace_id uuid;
  v_name text := nullif(btrim(coalesce(p_name, '')), '');
begin
  if v_user_id is null then
    raise exception 'Sign in to create a Network workspace' using errcode = '42501';
  end if;
  if v_name is null or char_length(v_name) < 3 or char_length(v_name) > 80 then
    raise exception 'Workspace names must be between 3 and 80 characters' using errcode = '22023';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(v_user_id::text, 723941));
  if exists (
    select 1 from public.tikora_network_workspaces w
    where w.created_by = v_user_id and lower(btrim(w.name)) = lower(v_name)
  ) then
    raise exception 'You already have a Network workspace with this name' using errcode = '23505';
  end if;
  insert into public.tikora_network_workspaces(name, created_by)
  values (v_name, v_user_id) returning id into v_workspace_id;
  insert into public.tikora_network_workspace_members(
    workspace_id, user_id, role, status, joined_at, invited_by
  ) values (v_workspace_id, v_user_id, 'owner', 'active', now(), v_user_id);
  insert into public.tikora_network_audit_events(
    workspace_id, actor_user_id, event_key, target_type, target_id, details
  ) values (
    v_workspace_id, v_user_id, 'workspace.created', 'workspace',
    v_workspace_id::text, jsonb_build_object('name', v_name)
  );
  return v_workspace_id;
end;
$create_network_workspace$;
revoke all on function public.tikora_network_create_workspace(text) from public, anon;
grant execute on function public.tikora_network_create_workspace(text) to authenticated;

alter table public.tikora_network_workspaces enable row level security;
alter table public.tikora_network_workspace_members enable row level security;
alter table public.tikora_network_gateways enable row level security;
alter table public.tikora_network_devices enable row level security;
alter table public.tikora_network_telemetry enable row level security;
alter table public.tikora_network_config_jobs enable row level security;
alter table public.tikora_network_audit_events enable row level security;

revoke all on table
  public.tikora_network_workspaces, public.tikora_network_workspace_members,
  public.tikora_network_gateways, public.tikora_network_devices,
  public.tikora_network_telemetry, public.tikora_network_config_jobs,
  public.tikora_network_audit_events
from public, anon, authenticated;
grant select on table
  public.tikora_network_workspaces, public.tikora_network_workspace_members,
  public.tikora_network_gateways, public.tikora_network_devices,
  public.tikora_network_telemetry, public.tikora_network_config_jobs,
  public.tikora_network_audit_events
to authenticated;
grant all on table
  public.tikora_network_workspaces, public.tikora_network_workspace_members,
  public.tikora_network_gateways, public.tikora_network_devices,
  public.tikora_network_telemetry, public.tikora_network_config_jobs,
  public.tikora_network_audit_events
to service_role;

create policy tikora_network_workspaces_member_read on public.tikora_network_workspaces
  for select to authenticated using (
    tikora_network_private.tikora_network_has_workspace_role(id, array['owner','admin','operator','viewer']::text[])
  );
create policy tikora_network_workspace_members_member_read on public.tikora_network_workspace_members
  for select to authenticated using (
    tikora_network_private.tikora_network_has_workspace_role(workspace_id, array['owner','admin','operator','viewer']::text[])
  );
create policy tikora_network_gateways_member_read on public.tikora_network_gateways
  for select to authenticated using (
    tikora_network_private.tikora_network_has_workspace_role(workspace_id, array['owner','admin','operator','viewer']::text[])
  );
create policy tikora_network_devices_member_read on public.tikora_network_devices
  for select to authenticated using (
    tikora_network_private.tikora_network_has_workspace_role(workspace_id, array['owner','admin','operator','viewer']::text[])
  );
create policy tikora_network_telemetry_member_read on public.tikora_network_telemetry
  for select to authenticated using (
    tikora_network_private.tikora_network_has_workspace_role(workspace_id, array['owner','admin','operator','viewer']::text[])
  );
create policy tikora_network_config_jobs_member_read on public.tikora_network_config_jobs
  for select to authenticated using (
    tikora_network_private.tikora_network_has_workspace_role(workspace_id, array['owner','admin','operator','viewer']::text[])
  );
create policy tikora_network_audit_admin_read on public.tikora_network_audit_events
  for select to authenticated using (
    tikora_network_private.tikora_network_has_workspace_role(workspace_id, array['owner','admin']::text[])
  );

comment on table public.tikora_network_workspaces is 'Network workspaces scoped to TIKORA authenticated owners and members.';
comment on table public.tikora_network_workspace_members is 'Role and membership state for each TIKORA Network workspace.';
comment on table public.tikora_network_gateways is 'Registry of explicitly paired gateway agents; rows are server-managed.';
comment on table public.tikora_network_devices is 'Device inventory reported by an authenticated paired gateway.';
comment on table public.tikora_network_telemetry is 'Timestamped telemetry snapshots received from an authenticated paired gateway.';
comment on table public.tikora_network_config_jobs is 'Auditable idempotent configuration jobs; browser clients cannot mutate jobs directly.';
comment on table public.tikora_network_audit_events is 'Append-only operational audit history for TIKORA Network workspaces.';
commit;
