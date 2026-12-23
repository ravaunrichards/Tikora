-- TIKORA Phase 5: ranking integrity evidence ledger.
-- This migration adds a service-only audit foundation. It deliberately does not
-- auto-penalize accounts or alter existing ranking scores without validated evidence.
begin;

create table if not exists public.tikora_ranking_integrity_events (
  id uuid primary key default gen_random_uuid(),
  detector text not null check (length(detector) between 2 and 80),
  event_type text not null check (event_type in (
    'duplicate_event', 'velocity_anomaly', 'viewer_inflation',
    'engagement_ring', 'gift_pattern_anomaly', 'account_farming',
    'ranking_score_spike', 'manual_review'
  )),
  subject_user_id uuid,
  actor_user_id uuid,
  source_event_key text,
  severity text not null default 'medium'
    check (severity in ('low', 'medium', 'high', 'critical')),
  confidence numeric(5,4) not null default 0
    check (confidence >= 0 and confidence <= 1),
  review_status text not null default 'pending'
    check (review_status in ('pending', 'confirmed', 'dismissed', 'resolved')),
  evidence jsonb not null default '{}'::jsonb
    check (jsonb_typeof(evidence) = 'object' and pg_column_size(evidence) <= 8192),
  reviewed_by uuid,
  reviewed_at timestamptz,
  review_note text check (review_note is null or length(review_note) <= 1000),
  created_at timestamptz not null default now(),
  constraint tikora_ranking_integrity_review_state check (
    (review_status = 'pending' and reviewed_at is null)
    or (review_status <> 'pending' and reviewed_at is not null)
  )
);

create unique index if not exists tikora_ranking_integrity_source_event_uidx
  on public.tikora_ranking_integrity_events(detector, source_event_key)
  where source_event_key is not null;

create index if not exists tikora_ranking_integrity_pending_idx
  on public.tikora_ranking_integrity_events(severity desc, created_at desc)
  where review_status = 'pending';

create index if not exists tikora_ranking_integrity_subject_idx
  on public.tikora_ranking_integrity_events(subject_user_id, created_at desc)
  where subject_user_id is not null;

alter table public.tikora_ranking_integrity_events enable row level security;
revoke all on public.tikora_ranking_integrity_events from public, anon, authenticated;
grant select, insert, update on public.tikora_ranking_integrity_events to service_role;

create or replace function public.record_tikora_ranking_integrity_event(
  p_detector text,
  p_event_type text,
  p_subject_user_id uuid default null,
  p_actor_user_id uuid default null,
  p_source_event_key text default null,
  p_severity text default 'medium',
  p_confidence numeric default 0,
  p_evidence jsonb default '{}'::jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'Service role required' using errcode = '42501';
  end if;

  if p_detector is null or length(p_detector) not between 2 and 80 then
    raise exception 'Invalid detector';
  end if;
  if p_event_type not in (
    'duplicate_event', 'velocity_anomaly', 'viewer_inflation',
    'engagement_ring', 'gift_pattern_anomaly', 'account_farming',
    'ranking_score_spike', 'manual_review'
  ) then
    raise exception 'Invalid integrity event type';
  end if;
  if p_severity not in ('low', 'medium', 'high', 'critical') then
    raise exception 'Invalid severity';
  end if;
  if p_confidence < 0 or p_confidence > 1 then
    raise exception 'Confidence must be between zero and one';
  end if;
  if p_evidence is null or jsonb_typeof(p_evidence) <> 'object'
     or pg_column_size(p_evidence) > 8192 then
    raise exception 'Evidence must be a JSON object no larger than 8 KiB';
  end if;

  insert into public.tikora_ranking_integrity_events (
    detector, event_type, subject_user_id, actor_user_id,
    source_event_key, severity, confidence, evidence
  ) values (
    p_detector, p_event_type, p_subject_user_id, p_actor_user_id,
    nullif(p_source_event_key, ''), p_severity, p_confidence, p_evidence
  )
  on conflict (detector, source_event_key) where source_event_key is not null
  do update set
    severity = excluded.severity,
    confidence = greatest(public.tikora_ranking_integrity_events.confidence, excluded.confidence),
    evidence = excluded.evidence
  returning id into v_id;

  return v_id;
end;
$$;

revoke all on function public.record_tikora_ranking_integrity_event(text,text,uuid,uuid,text,text,numeric,jsonb)
  from public, anon, authenticated;
grant execute on function public.record_tikora_ranking_integrity_event(text,text,uuid,uuid,text,text,numeric,jsonb)
  to service_role;

comment on table public.tikora_ranking_integrity_events is
  'Private evidence ledger for ranking-integrity signals. Signals require human or trusted backend review; this table does not itself penalize accounts or change rankings.';
comment on function public.record_tikora_ranking_integrity_event(text,text,uuid,uuid,text,text,numeric,jsonb) is
  'Idempotently records a bounded ranking-integrity signal. Service-role only; no automatic account sanctions.';

commit;
