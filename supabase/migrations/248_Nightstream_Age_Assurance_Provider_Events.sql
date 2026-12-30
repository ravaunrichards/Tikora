-- Track signed Yoti notification replay protection without storing identity documents or raw provider payloads.
alter table public.nightstream_age_assurance
  add column if not exists provider_event_sequence integer not null default 0
    check (provider_event_sequence >= 0),
  add column if not exists provider_event_id uuid;

create index if not exists nightstream_age_provider_reference_idx
  on public.nightstream_age_assurance(provider, provider_reference);
