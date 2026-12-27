begin;

alter table public.tikora_network_gateways
  add column public_key text
    check (public_key is null or char_length(public_key) between 40 and 512);

create table public.tikora_network_pairing_sessions (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.tikora_network_workspaces(id) on delete cascade,
  created_by uuid references public.profiles(id) on delete set null,
  code_hash text not null unique check (code_hash ~ '^[a-f0-9]{64}$'),
  public_key text check (public_key is null or char_length(public_key) between 40 and 512),
  public_key_fingerprint text check (
    public_key_fingerprint is null or public_key_fingerprint ~ '^[a-f0-9]{64}$'
  ),
  challenge_hash text check (challenge_hash is null or challenge_hash ~ '^[a-f0-9]{64}$'),
  gateway_id uuid references public.tikora_network_gateways(id) on delete set null,
  expires_at timestamptz not null,
  claimed_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  check ((claimed_at is null) = (public_key_fingerprint is null)),
  check ((claimed_at is null) = (challenge_hash is null)),
  check (completed_at is null or (claimed_at is not null and gateway_id is not null))
);
create index tikora_network_pairing_sessions_workspace_recent_idx
  on public.tikora_network_pairing_sessions(workspace_id, created_at desc);
create index tikora_network_pairing_sessions_expiry_idx
  on public.tikora_network_pairing_sessions(expires_at)
  where completed_at is null;

create table public.tikora_network_gateway_request_nonces (
  gateway_id uuid not null references public.tikora_network_gateways(id) on delete cascade,
  nonce uuid not null,
  created_at timestamptz not null default now(),
  primary key (gateway_id, nonce)
);
create index tikora_network_gateway_request_nonces_created_at_idx
  on public.tikora_network_gateway_request_nonces(created_at);

alter table public.tikora_network_pairing_sessions enable row level security;
alter table public.tikora_network_gateway_request_nonces enable row level security;
revoke all on table
  public.tikora_network_pairing_sessions,
  public.tikora_network_gateway_request_nonces
from public, anon, authenticated;
grant all on table
  public.tikora_network_pairing_sessions,
  public.tikora_network_gateway_request_nonces
to service_role;

create or replace function public.tikora_network_create_pairing_session(
  p_workspace_id uuid,
  p_code_hash text,
  p_expires_at timestamptz
)
returns uuid
language plpgsql
security definer
set search_path = ''
set row_security = off
as $create_network_pairing_session$
declare
  v_user_id uuid := auth.uid();
  v_pairing_id uuid;
  v_expiry timestamptz := p_expires_at;
  v_active_count integer;
begin
  if v_user_id is null then
    raise exception 'Sign in to pair a Network gateway' using errcode = '42501';
  end if;
  if p_code_hash is null or p_code_hash !~ '^[a-f0-9]{64}$' then
    raise exception 'Invalid pairing credential' using errcode = '22023';
  end if;
  if v_expiry is null or v_expiry <= now() or v_expiry > now() + interval '10 minutes' then
    raise exception 'Pairing credentials must expire within ten minutes' using errcode = '22023';
  end if;
  if not tikora_network_private.tikora_network_has_workspace_role(
    p_workspace_id, array['owner','admin','operator']::text[]
  ) then
    raise exception 'You do not have permission to pair gateways in this workspace'
      using errcode = '42501';
  end if;

  select count(*) into v_active_count
  from public.tikora_network_pairing_sessions s
  where s.workspace_id = p_workspace_id
    and s.completed_at is null
    and s.expires_at > now();

  if v_active_count >= 5 then
    raise exception 'This workspace already has five active pairing requests'
      using errcode = '54000';
  end if;

  insert into public.tikora_network_pairing_sessions(
    workspace_id, created_by, code_hash, expires_at
  )
  values (p_workspace_id, v_user_id, p_code_hash, v_expiry)
  returning id into v_pairing_id;

  insert into public.tikora_network_audit_events(
    workspace_id, actor_user_id, event_key, target_type, target_id, details
  )
  values (
    p_workspace_id, v_user_id, 'gateway.pairing_requested', 'pairing',
    v_pairing_id::text, jsonb_build_object('expires_at', v_expiry)
  );

  return v_pairing_id;
end;
$create_network_pairing_session$;

revoke all on function public.tikora_network_create_pairing_session(uuid, text, timestamptz)
  from public, anon;
grant execute on function public.tikora_network_create_pairing_session(uuid, text, timestamptz)
  to authenticated;

create or replace function public.tikora_network_claim_pairing_session(
  p_code_hash text,
  p_public_key text,
  p_public_key_fingerprint text,
  p_challenge_hash text
)
returns table(pairing_id uuid, workspace_id uuid, expires_at timestamptz)
language plpgsql
security definer
set search_path = ''
set row_security = off
as $claim_network_pairing_session$
begin
  if p_code_hash is null or p_code_hash !~ '^[a-f0-9]{64}$'
     or p_public_key is null or char_length(p_public_key) not between 40 and 512
     or p_public_key_fingerprint is null or p_public_key_fingerprint !~ '^[a-f0-9]{64}$'
     or p_challenge_hash is null or p_challenge_hash !~ '^[a-f0-9]{64}$' then
    raise exception 'Invalid gateway pairing proof' using errcode = '22023';
  end if;

  return query
  update public.tikora_network_pairing_sessions s
  set public_key = p_public_key,
      public_key_fingerprint = p_public_key_fingerprint,
      challenge_hash = p_challenge_hash,
      claimed_at = now()
  where s.code_hash = p_code_hash
    and s.expires_at > now()
    and s.claimed_at is null
    and s.completed_at is null
  returning s.id, s.workspace_id, s.expires_at;

  if not found then
    raise exception 'Pairing code is invalid, expired or already used'
      using errcode = '42501';
  end if;
end;
$claim_network_pairing_session$;

revoke all on function public.tikora_network_claim_pairing_session(text, text, text, text)
  from public, anon, authenticated;
grant execute on function public.tikora_network_claim_pairing_session(text, text, text, text)
  to service_role;

create or replace function public.tikora_network_complete_pairing_session(
  p_pairing_id uuid,
  p_challenge_hash text,
  p_public_key_fingerprint text,
  p_gateway_name text,
  p_agent_version text,
  p_operating_system text,
  p_capabilities jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
set row_security = off
as $complete_network_pairing_session$
declare
  v_session public.tikora_network_pairing_sessions%rowtype;
  v_gateway_id uuid;
  v_gateway_name text := nullif(btrim(coalesce(p_gateway_name, '')), '');
begin
  if p_pairing_id is null
     or p_challenge_hash is null or p_challenge_hash !~ '^[a-f0-9]{64}$'
     or p_public_key_fingerprint is null or p_public_key_fingerprint !~ '^[a-f0-9]{64}$'
     or p_capabilities is null or jsonb_typeof(p_capabilities) <> 'object' then
    raise exception 'Invalid gateway pairing completion' using errcode = '22023';
  end if;

  select * into v_session
  from public.tikora_network_pairing_sessions s
  where s.id = p_pairing_id
  for update;

  if not found
     or v_session.completed_at is not null
     or v_session.claimed_at is null
     or v_session.expires_at <= now()
     or v_session.challenge_hash <> p_challenge_hash
     or v_session.public_key_fingerprint <> p_public_key_fingerprint
     or v_session.public_key is null then
    raise exception 'Gateway pairing proof is invalid, expired or already completed'
      using errcode = '42501';
  end if;

  if exists (
    select 1 from public.tikora_network_gateways g
    where g.public_key_fingerprint = p_public_key_fingerprint
  ) then
    raise exception 'This gateway key is already registered' using errcode = '23505';
  end if;

  if v_gateway_name is null then
    v_gateway_name := 'Tikora Gateway ' || left(p_public_key_fingerprint, 8);
  end if;
  if char_length(v_gateway_name) > 100 then
    raise exception 'Gateway names must be 100 characters or fewer' using errcode = '22023';
  end if;

  insert into public.tikora_network_gateways(
    workspace_id, name, public_key_fingerprint, public_key,
    operating_system, agent_version, status, capabilities, paired_at, last_seen_at
  )
  values (
    v_session.workspace_id, v_gateway_name, p_public_key_fingerprint,
    v_session.public_key, nullif(btrim(coalesce(p_operating_system, '')), ''),
    nullif(btrim(coalesce(p_agent_version, '')), ''), 'active',
    p_capabilities, now(), now()
  )
  returning id into v_gateway_id;

  update public.tikora_network_pairing_sessions
  set completed_at = now(), gateway_id = v_gateway_id
  where id = p_pairing_id;

  insert into public.tikora_network_audit_events(
    workspace_id, actor_user_id, gateway_id, event_key, target_type, target_id, details
  )
  values (
    v_session.workspace_id, v_session.created_by, v_gateway_id,
    'gateway.paired', 'gateway', v_gateway_id::text,
    jsonb_build_object(
      'public_key_fingerprint', p_public_key_fingerprint,
      'agent_version', nullif(btrim(coalesce(p_agent_version, '')), ''),
      'operating_system', nullif(btrim(coalesce(p_operating_system, '')), '')
    )
  );

  return v_gateway_id;
end;
$complete_network_pairing_session$;

revoke all on function public.tikora_network_complete_pairing_session(uuid, text, text, text, text, text, jsonb)
  from public, anon, authenticated;
grant execute on function public.tikora_network_complete_pairing_session(uuid, text, text, text, text, text, jsonb)
  to service_role;

create or replace function public.tikora_network_register_gateway_nonce(
  p_gateway_id uuid,
  p_nonce uuid
)
returns table(gateway_id uuid, workspace_id uuid, public_key text)
language plpgsql
security definer
set search_path = ''
set row_security = off
as $register_network_gateway_nonce$
declare
  v_gateway public.tikora_network_gateways%rowtype;
  v_inserted integer;
begin
  if p_gateway_id is null or p_nonce is null then
    raise exception 'Invalid gateway request proof' using errcode = '22023';
  end if;

  select * into v_gateway
  from public.tikora_network_gateways g
  where g.id = p_gateway_id
    and g.status = 'active'
    and g.public_key is not null
  for update;

  if not found then
    raise exception 'Gateway is unavailable or revoked' using errcode = '42501';
  end if;

  insert into public.tikora_network_gateway_request_nonces(gateway_id, nonce)
  values (p_gateway_id, p_nonce)
  on conflict (gateway_id, nonce) do nothing;

  get diagnostics v_inserted = row_count;
  if v_inserted = 0 then
    raise exception 'Gateway request nonce has already been used' using errcode = '23505';
  end if;

  update public.tikora_network_gateways
  set last_seen_at = now(), updated_at = now()
  where id = p_gateway_id;

  delete from public.tikora_network_gateway_request_nonces
  where created_at < now() - interval '15 minutes';

  return query
  select v_gateway.id, v_gateway.workspace_id, v_gateway.public_key;
end;
$register_network_gateway_nonce$;

revoke all on function public.tikora_network_register_gateway_nonce(uuid, uuid)
  from public, anon, authenticated;
grant execute on function public.tikora_network_register_gateway_nonce(uuid, uuid)
  to service_role;

comment on table public.tikora_network_pairing_sessions is
  'Short-lived, one-time gateway pairing challenges; only server-side credentials can read or mutate sessions.';
comment on table public.tikora_network_gateway_request_nonces is
  'One-time request nonce ledger used to reject replayed Ed25519-signed gateway requests.';

commit;
