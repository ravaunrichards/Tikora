-- Enterprise diagnostics ledger. Writes are server-side only through system-diagnostics.
create table if not exists public.tikora_system_diagnostic_runs (
  id uuid primary key default gen_random_uuid(),
  initiated_by uuid references auth.users(id) on delete set null,
  trigger_type text not null default 'manual' check (trigger_type in ('manual', 'scheduled', 'incident_followup')),
  status text not null default 'running' check (status in ('running', 'completed', 'degraded', 'failed')),
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  check_count integer not null default 0 check (check_count >= 0),
  passed_count integer not null default 0 check (passed_count >= 0),
  warning_count integer not null default 0 check (warning_count >= 0),
  failed_count integer not null default 0 check (failed_count >= 0),
  summary jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.tikora_system_diagnostic_checks (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null references public.tikora_system_diagnostic_runs(id) on delete cascade,
  check_key text not null,
  component text not null,
  status text not null check (status in ('passed', 'warning', 'failed', 'not_tested')),
  severity text not null check (severity in ('info', 'low', 'medium', 'high', 'critical')),
  duration_ms integer not null default 0 check (duration_ms >= 0),
  message text not null,
  evidence jsonb not null default '{}'::jsonb,
  recommended_action text,
  created_at timestamptz not null default now()
);

create table if not exists public.tikora_system_incidents (
  id uuid primary key default gen_random_uuid(),
  fingerprint text not null unique,
  component text not null,
  check_key text not null,
  severity text not null check (severity in ('info', 'low', 'medium', 'high', 'critical')),
  status text not null default 'open' check (status in ('open', 'acknowledged', 'resolved', 'suppressed')),
  title text not null,
  latest_message text not null,
  occurrence_count integer not null default 1 check (occurrence_count > 0),
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  last_run_id uuid references public.tikora_system_diagnostic_runs(id) on delete set null,
  resolution_summary text,
  resolved_at timestamptz,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.tikora_system_repair_plans (
  id uuid primary key default gen_random_uuid(),
  incident_id uuid not null references public.tikora_system_incidents(id) on delete cascade,
  run_id uuid references public.tikora_system_diagnostic_runs(id) on delete set null,
  action_key text not null,
  title text not null,
  rationale text not null,
  risk_level text not null check (risk_level in ('low', 'medium', 'high', 'critical')),
  requires_approval boolean not null default true,
  approval_status text not null default 'pending' check (approval_status in ('pending', 'approved', 'rejected', 'cancelled')),
  execution_status text not null default 'not_executed' check (execution_status in ('not_executed', 'executing', 'succeeded', 'failed', 'rolled_back', 'not_implemented')),
  rollback_plan text not null,
  idempotency_key text unique,
  before_snapshot jsonb not null default '{}'::jsonb,
  after_snapshot jsonb not null default '{}'::jsonb,
  proposed_by uuid references auth.users(id) on delete set null,
  approved_by uuid references auth.users(id) on delete set null,
  approved_at timestamptz,
  executed_at timestamptz,
  execution_result jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.tikora_system_repair_events (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.tikora_system_repair_plans(id) on delete cascade,
  actor_id uuid references auth.users(id) on delete set null,
  event_type text not null check (event_type in ('proposed', 'approved', 'rejected', 'cancelled', 'started', 'succeeded', 'failed', 'rolled_back')),
  notes text not null,
  before_snapshot jsonb not null default '{}'::jsonb,
  after_snapshot jsonb not null default '{}'::jsonb,
  result jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- Repair audit events are immutable: future workflow changes append new events.
create or replace function public.prevent_tikora_system_repair_event_mutation()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $tiko_repair_audit$
begin
  raise exception 'Tikora repair events are append-only.' using errcode = '55000';
end;
$tiko_repair_audit$;

drop trigger if exists tikora_system_repair_events_append_only on public.tikora_system_repair_events;
create trigger tikora_system_repair_events_append_only
before update or delete on public.tikora_system_repair_events
for each row execute function public.prevent_tikora_system_repair_event_mutation();

revoke all on function public.prevent_tikora_system_repair_event_mutation() from public, anon, authenticated;

create table if not exists public.tikora_live_diagnostic_events (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid not null references auth.users(id) on delete cascade,
  client_session_id uuid not null,
  room_id uuid references public.live_rooms(id) on delete set null,
  event_key text not null,
  details jsonb not null default '{}'::jsonb,
  occurred_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists tikora_system_diagnostic_runs_started_idx
  on public.tikora_system_diagnostic_runs (started_at desc);
create index if not exists tikora_system_diagnostic_checks_run_idx
  on public.tikora_system_diagnostic_checks (run_id, created_at);
create index if not exists tikora_system_incidents_status_seen_idx
  on public.tikora_system_incidents (status, last_seen_at desc);
create index if not exists tikora_system_repair_plans_incident_idx
  on public.tikora_system_repair_plans (incident_id, created_at desc);
create index if not exists tikora_system_repair_events_plan_idx
  on public.tikora_system_repair_events (plan_id, created_at desc);
create index if not exists tikora_live_diagnostic_events_session_idx
  on public.tikora_live_diagnostic_events (client_session_id, occurred_at);
create index if not exists tikora_live_diagnostic_events_recent_idx
  on public.tikora_live_diagnostic_events (occurred_at desc);

alter table public.tikora_system_diagnostic_runs enable row level security;
alter table public.tikora_system_diagnostic_checks enable row level security;
alter table public.tikora_system_incidents enable row level security;
alter table public.tikora_system_repair_plans enable row level security;
alter table public.tikora_system_repair_events enable row level security;
alter table public.tikora_live_diagnostic_events enable row level security;

-- No direct client access. Authenticated administrators use the guarded Edge Function.
revoke all on table
  public.tikora_system_diagnostic_runs,
  public.tikora_system_diagnostic_checks,
  public.tikora_system_incidents,
  public.tikora_system_repair_plans,
  public.tikora_system_repair_events,
  public.tikora_live_diagnostic_events
from anon, authenticated;

grant all on table
  public.tikora_system_diagnostic_runs,
  public.tikora_system_diagnostic_checks,
  public.tikora_system_incidents,
  public.tikora_system_repair_plans,
  public.tikora_live_diagnostic_events
to service_role;

-- The service role may read and append repair events, but cannot rewrite history.
grant select, insert on table public.tikora_system_repair_events to service_role;
