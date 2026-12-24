-- Phase 14: auditable byte-integrity checks for centralized audio assets.
begin;

create table if not exists public.audio_asset_integrity_checks (
  id uuid primary key default gen_random_uuid(),
  asset_id text not null references public.audio_assets(id) on delete restrict,
  version_id uuid not null references public.audio_asset_versions(id) on delete restrict,
  expected_sha256 text not null check(expected_sha256 ~ '^[a-f0-9]{64}$'),
  actual_sha256 text check(actual_sha256 is null or actual_sha256 ~ '^[a-f0-9]{64}$'),
  expected_size_bytes bigint not null check(expected_size_bytes > 0),
  actual_size_bytes bigint check(actual_size_bytes is null or actual_size_bytes >= 0),
  signature_valid boolean,
  checksum_valid boolean,
  outcome text not null check(outcome in ('passed','failed','missing')),
  details text not null default '',
  checked_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists audio_asset_integrity_checks_asset_idx
  on public.audio_asset_integrity_checks(asset_id,created_at desc);
create index if not exists audio_asset_integrity_checks_version_idx
  on public.audio_asset_integrity_checks(version_id,created_at desc);

alter table public.audio_asset_installations
  add column if not exists operational_status text not null default 'unknown'
    check(operational_status in ('unknown','operational','degraded','offline')),
  add column if not exists health_checked_at timestamptz,
  add column if not exists health_checked_by uuid references public.profiles(id) on delete set null,
  add column if not exists health_note text not null default '';

alter table public.audio_asset_integrity_checks enable row level security;
revoke all on public.audio_asset_integrity_checks from public, anon, authenticated;
grant all on public.audio_asset_integrity_checks to service_role;

commit;
