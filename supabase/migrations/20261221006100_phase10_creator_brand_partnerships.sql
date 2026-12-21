-- Phase 10 extension: creator-managed brand partnership pipeline.
begin;
create table if not exists public.creator_brand_partnerships (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references public.profiles(id) on delete cascade,
  brand_name text not null check (char_length(trim(brand_name)) between 1 and 120),
  campaign_title text not null check (char_length(trim(campaign_title)) between 1 and 160),
  status text not null default 'prospect'
    check (status in ('prospect','contacted','negotiating','active','completed','declined')),
  proposed_amount_minor bigint not null default 0 check (proposed_amount_minor >= 0),
  currency_code text not null default 'USD' check (currency_code ~ '^[A-Z]{3}$'),
  start_date date,
  end_date date,
  notes text not null default '' check (char_length(notes) <= 4000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_date is null or start_date is null or end_date >= start_date)
);
create index if not exists creator_brand_partnerships_owner_updated_idx
  on public.creator_brand_partnerships(creator_id,updated_at desc);
alter table public.creator_brand_partnerships enable row level security;
drop policy if exists "creators manage their own brand partnerships" on public.creator_brand_partnerships;
create policy "creators manage their own brand partnerships"
  on public.creator_brand_partnerships for all to authenticated
  using (creator_id=(select auth.uid()))
  with check (creator_id=(select auth.uid()));
revoke all on public.creator_brand_partnerships from anon;
grant select,insert,update,delete on public.creator_brand_partnerships to authenticated;
grant select,insert,update,delete on public.creator_brand_partnerships to service_role;
commit;
