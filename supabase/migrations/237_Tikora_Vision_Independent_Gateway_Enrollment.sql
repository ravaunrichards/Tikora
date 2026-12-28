-- Tikora migration 237: TIKORA Vision Independent Gateway Enrollment
-- Native Supabase version: 20261228093000
-- CCTV-capable gateways are distinct identities from read-only TIKORA Network host telemetry agents.

begin;

create table public.tikora_vision_gateways (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.tikora_network_workspaces(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 100),
  public_key text not null check (public_key ~ '^[A-Za-z0-9_-]{43}$'),
  public_key_fingerprint text not null unique check (public_key_fingerprint ~ '^[a-f0-9]{64}$'),
  operating_system text,
  agent_version text,
  status text not null default 'pending'
    check (status in ('pending','active','offline','revoked')),
  capabilities jsonb not null default '{}'::jsonb
    check (jsonb_typeof(capabilities) = 'object' and pg_column_size(capabilities) <= 8192),
  paired_at timestamptz,
  last_seen_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (workspace_id, id),
  check (status <> 'active' or paired_at is not null),
  check (status <> 'offline' or paired_at is not null),
  check (status <> 'pending' or paired_at is null),
  check ((status = 'revoked') = (revoked_at is not null))
);
create index tikora_vision_gateways_workspace_status_idx
  on public.tikora_vision_gateways(workspace_id, status, created_at desc);

create table public.tikora_vision_gateway_pairing_sessions (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.tikora_network_workspaces(id) on delete cascade,
  created_by uuid references public.profiles(id) on delete set null,
  code_hash text not null unique check (code_hash ~ '^[a-f0-9]{64}$'),
  public_key text check (public_key is null or public_key ~ '^[A-Za-z0-9_-]{43}$'),
  public_key_fingerprint text check (public_key_fingerprint is null or public_key_fingerprint ~ '^[a-f0-9]{64}$'),
  challenge_hash text check (challenge_hash is null or challenge_hash ~ '^[a-f0-9]{64}$'),
  gateway_id uuid references public.tikora_vision_gateways(id) on delete set null,
  expires_at timestamptz not null,
  claimed_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  check ((claimed_at is null) = (public_key is null)),
  check ((claimed_at is null) = (public_key_fingerprint is null)),
  check ((claimed_at is null) = (challenge_hash is null)),
  check (completed_at is null or (claimed_at is not null and gateway_id is not null))
);
create index tikora_vision_pairing_workspace_recent_idx
  on public.tikora_vision_gateway_pairing_sessions(workspace_id, created_at desc);
create index tikora_vision_pairing_expiry_idx
  on public.tikora_vision_gateway_pairing_sessions(expires_at)
  where completed_at is null;

create table public.tikora_vision_gateway_nonces (
  gateway_id uuid not null references public.tikora_vision_gateways(id) on delete cascade,
  nonce uuid not null,
  created_at timestamptz not null default now(),
  primary key (gateway_id, nonce)
);
create index tikora_vision_gateway_nonces_created_at_idx
  on public.tikora_vision_gateway_nonces(created_at);

-- Move all camera inventory records onto the dedicated Vision gateway identity.
alter table public.tikora_vision_cameras
  drop constraint if exists tikora_vision_cameras_workspace_id_gateway_id_fkey;
alter table public.tikora_vision_cameras
  add constraint tikora_vision_cameras_workspace_id_gateway_id_fkey
  foreign key (workspace_id, gateway_id)
  references public.tikora_vision_gateways(workspace_id, id) on delete cascade;

alter table public.tikora_vision_sensors
  drop constraint if exists tikora_vision_sensors_workspace_id_gateway_id_fkey;
alter table public.tikora_vision_sensors
  add constraint tikora_vision_sensors_workspace_id_gateway_id_fkey
  foreign key (workspace_id, gateway_id)
  references public.tikora_vision_gateways(workspace_id, id) on delete cascade;

alter table public.tikora_vision_events
  drop constraint if exists tikora_vision_events_gateway_id_fkey;
alter table public.tikora_vision_events
  add constraint tikora_vision_events_gateway_id_fkey
  foreign key (gateway_id) references public.tikora_vision_gateways(id) on delete set null;

alter table public.tikora_vision_recordings
  drop constraint if exists tikora_vision_recordings_gateway_id_fkey;
alter table public.tikora_vision_recordings
  add constraint tikora_vision_recordings_gateway_id_fkey
  foreign key (gateway_id) references public.tikora_vision_gateways(id) on delete set null;

alter table public.tikora_vision_gateways enable row level security;
alter table public.tikora_vision_gateway_pairing_sessions enable row level security;
alter table public.tikora_vision_gateway_nonces enable row level security;

revoke all on table
  public.tikora_vision_gateways,
  public.tikora_vision_gateway_pairing_sessions,
  public.tikora_vision_gateway_nonces
from public, anon, authenticated;

grant select on table public.tikora_vision_gateways to authenticated;
grant all on table
  public.tikora_vision_gateways,
  public.tikora_vision_gateway_pairing_sessions,
  public.tikora_vision_gateway_nonces
to service_role;

create policy tikora_vision_gateways_member_read
  on public.tikora_vision_gateways for select to authenticated
  using (tikora_network_private.tikora_network_has_workspace_role(
    workspace_id, array['owner','admin','operator','viewer']::text[]
  ));


do $vision_gateway_realtime_publication$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
       where pubname = 'supabase_realtime'
         and schemaname = 'public'
         and tablename = 'tikora_vision_gateways'
     ) then
    alter publication supabase_realtime add table public.tikora_vision_gateways;
  end if;
end;
$vision_gateway_realtime_publication$;

-- Claiming and completing pairing happens only through the trusted Edge Function,
-- which verifies the one-time code and an Ed25519 challenge signature first.
create or replace function public.tikora_vision_claim_gateway_pairing(
  p_code_hash text,
  p_public_key text,
  p_public_key_fingerprint text,
  p_challenge_hash text,
  p_name text,
  p_operating_system text default null,
  p_agent_version text default null,
  p_capabilities jsonb default '{}'::jsonb
)
returns table(pairing_id uuid, workspace_id uuid, gateway_id uuid, expires_at timestamptz)
language plpgsql
security definer
set search_path = ''
set row_security = off
as $claim_tikora_vision_gateway$
declare
  v_pairing public.tikora_vision_gateway_pairing_sessions%rowtype;
  v_gateway_id uuid;
begin
  if p_code_hash is null or p_code_hash !~ '^[a-f0-9]{64}$'
    or p_public_key is null or p_public_key !~ '^[A-Za-z0-9_-]{43}$'
    or p_public_key_fingerprint is null or p_public_key_fingerprint !~ '^[a-f0-9]{64}$'
    or p_challenge_hash is null or p_challenge_hash !~ '^[a-f0-9]{64}$'
    or p_name is null or char_length(btrim(p_name)) not between 1 and 100
    or coalesce(jsonb_typeof(p_capabilities), '') <> 'object'
    or pg_column_size(p_capabilities) > 8192 then
    raise exception 'Invalid Vision gateway pairing claim' using errcode = '22023';
  end if;

  select * into v_pairing
    from public.tikora_vision_gateway_pairing_sessions s
   where s.code_hash = p_code_hash
     and s.claimed_at is null
     and s.completed_at is null
     and s.expires_at > now()
   for update;

  if not found then
    raise exception 'Vision gateway pairing code is invalid, expired, or already claimed'
      using errcode = '42501';
  end if;

  if exists (
    select 1 from public.tikora_vision_gateways g
    where g.public_key_fingerprint = p_public_key_fingerprint
  ) then
    raise exception 'Vision gateway public key is already registered'
      using errcode = '23505';
  end if;

  insert into public.tikora_vision_gateways(
    workspace_id, name, public_key, public_key_fingerprint,
    operating_system, agent_version, capabilities, status
  ) values (
    v_pairing.workspace_id, btrim(p_name), p_public_key, p_public_key_fingerprint,
    nullif(btrim(coalesce(p_operating_system, '')), ''),
    nullif(btrim(coalesce(p_agent_version, '')), ''),
    coalesce(p_capabilities, '{}'::jsonb), 'pending'
  )
  returning id into v_gateway_id;

  update public.tikora_vision_gateway_pairing_sessions s
     set public_key = p_public_key,
         public_key_fingerprint = p_public_key_fingerprint,
         challenge_hash = p_challenge_hash,
         gateway_id = v_gateway_id,
         claimed_at = now()
   where s.id = v_pairing.id;

  insert into public.tikora_vision_events(
    workspace_id, gateway_id, event_type, severity, occurred_at, details
  ) values (
    v_pairing.workspace_id, v_gateway_id, 'gateway.pairing.claimed', 'notice', now(),
    jsonb_build_object('name', btrim(p_name), 'operating_system', p_operating_system, 'agent_version', p_agent_version)
  );

  return query select v_pairing.id, v_pairing.workspace_id, v_gateway_id, v_pairing.expires_at;
end;
$claim_tikora_vision_gateway$;

create or replace function public.tikora_vision_complete_gateway_pairing(p_pairing_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
set row_security = off
as $complete_tikora_vision_gateway$
declare
  v_pairing public.tikora_vision_gateway_pairing_sessions%rowtype;
begin
  if p_pairing_id is null then
    raise exception 'A pairing session is required' using errcode = '22023';
  end if;

  select * into v_pairing
    from public.tikora_vision_gateway_pairing_sessions s
   where s.id = p_pairing_id
   for update;

  if not found or v_pairing.claimed_at is null or v_pairing.completed_at is not null
    or v_pairing.gateway_id is null or v_pairing.expires_at <= now() then
    raise exception 'Vision gateway pairing session is invalid or expired' using errcode = '42501';
  end if;

  update public.tikora_vision_gateways
     set status = 'active', paired_at = now(), last_seen_at = now(), updated_at = now()
   where id = v_pairing.gateway_id
     and workspace_id = v_pairing.workspace_id
     and status = 'pending';

  if not found then
    raise exception 'Pending Vision gateway was not found' using errcode = 'P0002';
  end if;

  update public.tikora_vision_gateway_pairing_sessions
     set completed_at = now()
   where id = v_pairing.id;

  insert into public.tikora_vision_events(
    workspace_id, gateway_id, event_type, severity, occurred_at, details
  ) values (
    v_pairing.workspace_id, v_pairing.gateway_id, 'gateway.paired', 'notice', now(), '{}'::jsonb
  );

  return true;
end;
$complete_tikora_vision_gateway$;

create or replace function public.tikora_vision_register_gateway_nonce(p_gateway_id uuid, p_nonce uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
set row_security = off
as $register_tikora_vision_gateway_nonce$
declare
  v_inserted integer;
begin
  if p_gateway_id is null or p_nonce is null then
    raise exception 'Invalid Vision gateway request proof' using errcode = '22023';
  end if;

  perform 1 from public.tikora_vision_gateways g
   where g.id = p_gateway_id and g.status = 'active'
   for update;

  if not found then
    raise exception 'Vision gateway is unavailable or revoked' using errcode = '42501';
  end if;

  insert into public.tikora_vision_gateway_nonces(gateway_id, nonce)
  values (p_gateway_id, p_nonce)
  on conflict do nothing;

  get diagnostics v_inserted = row_count;
  if v_inserted = 0 then
    raise exception 'Vision gateway request nonce has already been used' using errcode = '23505';
  end if;

  update public.tikora_vision_gateways
     set last_seen_at = now(), updated_at = now()
   where id = p_gateway_id and status = 'active';

  delete from public.tikora_vision_gateway_nonces
   where created_at < now() - interval '15 minutes';

  return true;
end;
$register_tikora_vision_gateway_nonce$;

create or replace function public.tikora_vision_revoke_gateway(
  p_workspace_id uuid,
  p_gateway_id uuid,
  p_reason text default null
)
returns boolean
language plpgsql
security definer
set search_path = ''
set row_security = off
as $revoke_tikora_vision_gateway$
declare
  v_user_id uuid := auth.uid();
  v_status text;
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
begin
  if v_user_id is null then
    raise exception 'Sign in to revoke a Vision gateway' using errcode = '42501';
  end if;
  if p_workspace_id is null or p_gateway_id is null then
    raise exception 'A workspace and gateway are required' using errcode = '22023';
  end if;
  if v_reason is not null and char_length(v_reason) > 280 then
    raise exception 'Vision gateway revocation reason must be 280 characters or fewer'
      using errcode = '22023';
  end if;
  if not tikora_network_private.tikora_network_has_workspace_role(
    p_workspace_id, array['owner','admin']::text[]
  ) then
    raise exception 'You do not have permission to revoke gateways in this workspace'
      using errcode = '42501';
  end if;

  select g.status into v_status
    from public.tikora_vision_gateways g
   where g.workspace_id = p_workspace_id and g.id = p_gateway_id
   for update;

  if not found then
    raise exception 'Vision gateway not found in this workspace' using errcode = 'P0002';
  end if;
  if v_status = 'revoked' then
    return false;
  end if;

  update public.tikora_vision_gateways
     set status = 'revoked', revoked_at = coalesce(revoked_at, now()), updated_at = now()
   where id = p_gateway_id and workspace_id = p_workspace_id;

  update public.tikora_vision_cameras
     set state = 'offline', updated_at = now()
   where gateway_id = p_gateway_id
     and state = 'online';

  update public.tikora_vision_sensors
     set state = 'offline', updated_at = now()
   where gateway_id = p_gateway_id
     and state in ('online', 'triggered');

  insert into public.tikora_vision_events(
    workspace_id, gateway_id, event_type, severity, occurred_at, details
  ) values (
    p_workspace_id, p_gateway_id, 'gateway.revoked', 'warning', now(),
    jsonb_build_object('previous_status', v_status, 'reason', v_reason)
  );

  return true;
end;
$revoke_tikora_vision_gateway$;

revoke all on function public.tikora_vision_claim_gateway_pairing(text, text, text, text, text, text, text, jsonb)
  from public, anon, authenticated;
revoke all on function public.tikora_vision_complete_gateway_pairing(uuid)
  from public, anon, authenticated;
revoke all on function public.tikora_vision_register_gateway_nonce(uuid, uuid)
  from public, anon, authenticated;
grant execute on function public.tikora_vision_claim_gateway_pairing(text, text, text, text, text, text, text, jsonb)
  to service_role;
grant execute on function public.tikora_vision_complete_gateway_pairing(uuid)
  to service_role;
grant execute on function public.tikora_vision_register_gateway_nonce(uuid, uuid)
  to service_role;
revoke all on function public.tikora_vision_revoke_gateway(uuid, uuid, text) from public, anon;
grant execute on function public.tikora_vision_revoke_gateway(uuid, uuid, text) to authenticated;

comment on table public.tikora_vision_gateways is
  'Dedicated CCTV-capable gateway identities. Separate from TIKORA Network host telemetry gateways.';
comment on table public.tikora_vision_gateway_pairing_sessions is
  'Short-lived one-time Vision gateway enrollment challenges. Plaintext codes never persist.';
comment on table public.tikora_vision_gateway_nonces is
  'One-time nonce ledger for replay-resistant Ed25519-signed Vision gateway requests.';

commit;
