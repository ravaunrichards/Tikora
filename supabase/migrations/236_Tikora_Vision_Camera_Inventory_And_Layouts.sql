-- Tikora migration 236: Tikora Vision Camera Inventory And Layouts
-- Native Supabase version: 20261228090000
-- Secure metadata foundation only. Camera credentials and stream URLs stay on the local Vision gateway.

begin;

create table public.tikora_vision_cameras (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.tikora_network_workspaces(id) on delete cascade,
  gateway_id uuid not null,
  camera_key text not null check (char_length(btrim(camera_key)) between 1 and 180),
  name text not null check (char_length(btrim(name)) between 1 and 120),
  manufacturer text check (manufacturer is null or char_length(manufacturer) <= 120),
  model text check (model is null or char_length(model) <= 120),
  source_protocol text not null default 'unknown'
    check (source_protocol in ('onvif','rtsp','vendor_api','dvr_channel','usb','mobile','unknown')),
  state text not null default 'discovered'
    check (state in ('discovered','online','offline','degraded','disabled','retired')),
  location_label text check (location_label is null or char_length(location_label) <= 160),
  capabilities jsonb not null default '{}'::jsonb
    check (jsonb_typeof(capabilities) = 'object' and pg_column_size(capabilities) <= 8192),
  last_seen_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (workspace_id, id),
  unique (gateway_id, camera_key),
  foreign key (workspace_id, gateway_id)
    references public.tikora_network_gateways(workspace_id, id) on delete cascade
);

create index tikora_vision_cameras_workspace_state_idx
  on public.tikora_vision_cameras(workspace_id, state, name);
create index tikora_vision_cameras_gateway_seen_idx
  on public.tikora_vision_cameras(gateway_id, last_seen_at desc);

create table public.tikora_vision_sensors (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.tikora_network_workspaces(id) on delete cascade,
  gateway_id uuid not null,
  sensor_key text not null check (char_length(btrim(sensor_key)) between 1 and 180),
  camera_id uuid references public.tikora_vision_cameras(id) on delete set null,
  name text not null check (char_length(btrim(name)) between 1 and 120),
  sensor_kind text not null
    check (sensor_kind in ('motion','photocell','door','window','glass_break','beam','smoke','carbon_monoxide','temperature','humidity','water_leak','vibration','panic','relay','other')),
  transport text not null default 'unknown'
    check (transport in ('dry_contact','gpio','rs485','modbus','mqtt','zigbee_gateway','zwave_gateway','matter_gateway','vendor_api','unknown')),
  state text not null default 'offline'
    check (state in ('online','offline','triggered','fault','disabled')),
  capabilities jsonb not null default '{}'::jsonb
    check (jsonb_typeof(capabilities) = 'object' and pg_column_size(capabilities) <= 8192),
  last_event_at timestamptz,
  last_seen_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (gateway_id, sensor_key),
  foreign key (workspace_id, gateway_id)
    references public.tikora_network_gateways(workspace_id, id) on delete cascade
);

create index tikora_vision_sensors_workspace_state_idx
  on public.tikora_vision_sensors(workspace_id, sensor_kind, state);
create index tikora_vision_sensors_camera_idx
  on public.tikora_vision_sensors(camera_id) where camera_id is not null;

create table public.tikora_vision_events (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.tikora_network_workspaces(id) on delete cascade,
  gateway_id uuid references public.tikora_network_gateways(id) on delete set null,
  camera_id uuid references public.tikora_vision_cameras(id) on delete set null,
  sensor_id uuid references public.tikora_vision_sensors(id) on delete set null,
  event_type text not null check (event_type ~ '^[a-z][a-z0-9_.-]{1,99}$'),
  severity text not null default 'notice'
    check (severity in ('info','notice','warning','critical')),
  occurred_at timestamptz not null,
  details jsonb not null default '{}'::jsonb
    check (jsonb_typeof(details) = 'object' and pg_column_size(details) <= 32768),
  created_at timestamptz not null default now()
);

create index tikora_vision_events_workspace_time_idx
  on public.tikora_vision_events(workspace_id, occurred_at desc);
create index tikora_vision_events_camera_time_idx
  on public.tikora_vision_events(camera_id, occurred_at desc);
create index tikora_vision_events_sensor_time_idx
  on public.tikora_vision_events(sensor_id, occurred_at desc);

create table public.tikora_vision_recordings (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.tikora_network_workspaces(id) on delete cascade,
  gateway_id uuid references public.tikora_network_gateways(id) on delete set null,
  camera_id uuid references public.tikora_vision_cameras(id) on delete set null,
  recording_key text not null check (char_length(btrim(recording_key)) between 1 and 180),
  storage_backend text not null
    check (storage_backend in ('edge','nvr','object_storage','supabase_storage','vendor_archive')),
  storage_key text not null check (char_length(btrim(storage_key)) between 1 and 512),
  status text not null default 'processing'
    check (status in ('recording','processing','ready','failed','expired')),
  started_at timestamptz not null,
  ended_at timestamptz,
  duration_seconds integer check (duration_seconds is null or duration_seconds between 0 and 604800),
  size_bytes bigint check (size_bytes is null or size_bytes >= 0),
  content_type text check (content_type is null or content_type in ('video/mp4','video/webm','video/x-matroska','application/octet-stream')),
  sha256 text check (sha256 is null or sha256 ~ '^[a-f0-9]{64}$'),
  created_at timestamptz not null default now(),
  unique (gateway_id, recording_key),
  check (ended_at is null or ended_at >= started_at)
);

create index tikora_vision_recordings_workspace_time_idx
  on public.tikora_vision_recordings(workspace_id, started_at desc);
create index tikora_vision_recordings_camera_time_idx
  on public.tikora_vision_recordings(camera_id, started_at desc);


do $vision_realtime_publication$
declare
  v_table_name text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach v_table_name in array array[
      'tikora_vision_cameras',
      'tikora_vision_sensors',
      'tikora_vision_events'
    ]
    loop
      if not exists (
        select 1
        from pg_publication_tables
        where pubname = 'supabase_realtime'
          and schemaname = 'public'
          and tablename = v_table_name
      ) then
        execute format('alter publication %I add table public.%I', 'supabase_realtime', v_table_name);
      end if;
    end loop;
  end if;
end;
$vision_realtime_publication$;

create table public.tikora_vision_layouts (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.tikora_network_workspaces(id) on delete cascade,
  owner_user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  grid_columns smallint not null default 2 check (grid_columns between 1 and 8),
  layout_config jsonb not null default '{"cameraIds":[]}'::jsonb
    check (jsonb_typeof(layout_config) = 'object' and pg_column_size(layout_config) <= 16384),
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index tikora_vision_layouts_owner_updated_idx
  on public.tikora_vision_layouts(owner_user_id, workspace_id, updated_at desc);

alter table public.tikora_vision_cameras enable row level security;
alter table public.tikora_vision_sensors enable row level security;
alter table public.tikora_vision_events enable row level security;
alter table public.tikora_vision_recordings enable row level security;
alter table public.tikora_vision_layouts enable row level security;

revoke all on table
  public.tikora_vision_cameras,
  public.tikora_vision_sensors,
  public.tikora_vision_events,
  public.tikora_vision_recordings,
  public.tikora_vision_layouts
from public, anon, authenticated;

grant select on table
  public.tikora_vision_cameras,
  public.tikora_vision_sensors,
  public.tikora_vision_events,
  public.tikora_vision_recordings
to authenticated;

grant select, insert, update, delete on table public.tikora_vision_layouts to authenticated;

grant all on table
  public.tikora_vision_cameras,
  public.tikora_vision_sensors,
  public.tikora_vision_events,
  public.tikora_vision_recordings,
  public.tikora_vision_layouts
to service_role;

create policy tikora_vision_cameras_member_read
  on public.tikora_vision_cameras for select to authenticated
  using (tikora_network_private.tikora_network_has_workspace_role(
    workspace_id, array['owner','admin','operator','viewer']::text[]
  ));

create policy tikora_vision_sensors_member_read
  on public.tikora_vision_sensors for select to authenticated
  using (tikora_network_private.tikora_network_has_workspace_role(
    workspace_id, array['owner','admin','operator','viewer']::text[]
  ));

create policy tikora_vision_events_member_read
  on public.tikora_vision_events for select to authenticated
  using (tikora_network_private.tikora_network_has_workspace_role(
    workspace_id, array['owner','admin','operator','viewer']::text[]
  ));

create policy tikora_vision_recordings_member_read
  on public.tikora_vision_recordings for select to authenticated
  using (tikora_network_private.tikora_network_has_workspace_role(
    workspace_id, array['owner','admin','operator','viewer']::text[]
  ));

create policy tikora_vision_layouts_owner_read
  on public.tikora_vision_layouts for select to authenticated
  using (
    owner_user_id = (select auth.uid())
    and tikora_network_private.tikora_network_has_workspace_role(
      workspace_id, array['owner','admin','operator','viewer']::text[]
    )
  );

create policy tikora_vision_layouts_owner_insert
  on public.tikora_vision_layouts for insert to authenticated
  with check (
    owner_user_id = (select auth.uid())
    and tikora_network_private.tikora_network_has_workspace_role(
      workspace_id, array['owner','admin','operator']::text[]
    )
  );

create policy tikora_vision_layouts_owner_update
  on public.tikora_vision_layouts for update to authenticated
  using (
    owner_user_id = (select auth.uid())
    and tikora_network_private.tikora_network_has_workspace_role(
      workspace_id, array['owner','admin','operator']::text[]
    )
  )
  with check (
    owner_user_id = (select auth.uid())
    and tikora_network_private.tikora_network_has_workspace_role(
      workspace_id, array['owner','admin','operator']::text[]
    )
  );

create policy tikora_vision_layouts_owner_delete
  on public.tikora_vision_layouts for delete to authenticated
  using (
    owner_user_id = (select auth.uid())
    and tikora_network_private.tikora_network_has_workspace_role(
      workspace_id, array['owner','admin','operator']::text[]
    )
  );

comment on table public.tikora_vision_cameras is
  'Camera inventory metadata from verified Vision gateways. Camera credentials and stream URLs are never stored here.';
comment on table public.tikora_vision_sensors is
  'Sensor inventory and capability metadata from verified Vision gateways.';
comment on table public.tikora_vision_events is
  'Timestamped CCTV and sensor event metadata; media bytes are stored separately.';
comment on table public.tikora_vision_recordings is
  'Private recording metadata and opaque storage keys; clients must obtain playback authorization separately.';
comment on table public.tikora_vision_layouts is
  'User-owned TIKORA Vision camera-wall layouts scoped to an authorized Network workspace.';

commit;
