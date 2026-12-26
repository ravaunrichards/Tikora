begin;

create table if not exists public.tikora_modes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  mode_key text not null check (char_length(mode_key) between 1 and 80),
  name text not null check (char_length(btrim(name)) between 1 and 80),
  description text not null default '',
  icon text not null default 'sparkles',
  color text not null default '#8b7cf6',
  settings jsonb not null default
    '{"mute_tikora_sounds":false,"reduce_motion":false,"dim_interface":false,"auto_decline_calls":false,"auto_decline_message":""}'::jsonb
    check (jsonb_typeof(settings) = 'object'),
  is_custom boolean not null default false,
  is_active boolean not null default false,
  activation_source text not null default 'manual'
    check (activation_source in ('manual', 'schedule')),
  sort_order smallint not null default 100,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint tikora_modes_owner_id_id_unique unique (owner_id, id),
  constraint tikora_modes_owner_key_unique unique (owner_id, mode_key)
);

create unique index if not exists tikora_modes_one_active_per_owner_idx
  on public.tikora_modes(owner_id)
  where is_active;

create index if not exists tikora_modes_owner_order_idx
  on public.tikora_modes(owner_id, sort_order, created_at);

create table if not exists public.tikora_mode_routines (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  mode_id uuid not null,
  name text not null check (char_length(btrim(name)) between 1 and 100),
  trigger_type text not null default 'schedule'
    check (trigger_type in ('schedule', 'manual')),
  days_of_week smallint[] not null default array[1,2,3,4,5]::smallint[]
    check (
      cardinality(days_of_week) between 1 and 7
      and 0 <= all(days_of_week)
      and 6 >= all(days_of_week)
    ),
  start_time time not null default '22:00',
  end_time time not null default '07:00',
  timezone_name text not null default 'UTC',
  is_enabled boolean not null default true,
  priority smallint not null default 100,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint tikora_mode_routines_owner_mode_fk
    foreign key (owner_id, mode_id)
    references public.tikora_modes(owner_id, id) on delete cascade
);

create index if not exists tikora_mode_routines_owner_enabled_idx
  on public.tikora_mode_routines(owner_id, is_enabled, priority);

alter table public.tikora_modes enable row level security;
alter table public.tikora_mode_routines enable row level security;

revoke all on table public.tikora_modes from public, anon;
revoke all on table public.tikora_mode_routines from public, anon;
grant select, insert, update, delete on table public.tikora_modes to authenticated;
grant select, insert, update, delete on table public.tikora_mode_routines to authenticated;

drop policy if exists tikora_modes_owner_all on public.tikora_modes;
create policy tikora_modes_owner_all
  on public.tikora_modes for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

drop policy if exists tikora_mode_routines_owner_all on public.tikora_mode_routines;
create policy tikora_mode_routines_owner_all
  on public.tikora_mode_routines for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

create or replace function public.set_tikora_active_mode(
  p_mode_id uuid default null,
  p_activation_source text default 'manual'
)
returns boolean
language plpgsql
security definer
set search_path = ''
set row_security = off
as $set_tikora_active_mode$
declare
  v_user_id uuid := auth.uid();
  v_updated_id uuid;
begin
  if v_user_id is null then
    raise exception 'Sign in to change Tikora modes';
  end if;
  if p_activation_source is null or p_activation_source not in ('manual', 'schedule') then
    raise exception 'Choose a supported mode activation source';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(v_user_id::text, 0)
  );

  if p_mode_id is not null and not exists (
    select 1 from public.tikora_modes m
    where m.id = p_mode_id and m.owner_id = v_user_id
  ) then
    raise exception 'This mode does not belong to your Tikora account';
  end if;

  update public.tikora_modes
  set is_active = false, updated_at = now()
  where owner_id = v_user_id and is_active;

  if p_mode_id is null then
    return true;
  end if;

  update public.tikora_modes
  set is_active = true,
      activation_source = p_activation_source,
      updated_at = now()
  where id = p_mode_id and owner_id = v_user_id
  returning id into v_updated_id;

  return v_updated_id is not null;
end;
$set_tikora_active_mode$;

revoke all on function public.set_tikora_active_mode(uuid, text) from public, anon;
grant execute on function public.set_tikora_active_mode(uuid, text) to authenticated;

do $tikora_modes_realtime$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'tikora_modes'
  ) then
    alter publication supabase_realtime add table public.tikora_modes;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'tikora_mode_routines'
  ) then
    alter publication supabase_realtime add table public.tikora_mode_routines;
  end if;
end;
$tikora_modes_realtime$;

commit;
