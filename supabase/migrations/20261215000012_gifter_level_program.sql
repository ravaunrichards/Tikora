-- Correct gifter levels using the exact cumulative coin thresholds shown in the
-- Permanent/Temporary reference screenshots, and implement opt-in/out for the program.

-- The catalogue has a UNIQUE constraint on xp_required. Updating thresholds in place
-- can transiently collide with another level's old threshold (PostgreSQL checks
-- non-deferrable unique constraints row by row). Drop and recreate the constraint
-- inside this migration transaction so the final catalogue remains unique.
alter table tikora.gifter_level_catalog
  drop constraint if exists gifter_level_catalog_xp_required_key;

update tikora.gifter_level_catalog as catalog
set xp_required = levels.coins_required
from (values
  (1, 1),
  (2, 8),
  (3, 18),
  (4, 34),
  (5, 56),
  (6, 90),
  (7, 140),
  (8, 220),
  (9, 340),
  (10, 530),
  (11, 820),
  (12, 1260),
  (13, 1920),
  (14, 2840),
  (15, 4340),
  (16, 6420),
  (17, 9280),
  (18, 13500),
  (19, 19400),
  (20, 27600),
  (21, 39600),
  (22, 54600),
  (23, 75800),
  (24, 105000),
  (25, 144000),
  (26, 196000),
  (27, 265000),
  (28, 357000),
  (29, 478000),
  (30, 637000),
  (31, 845000),
  (32, 1120000),
  (33, 1470000),
  (34, 1920000),
  (35, 2500000),
  (36, 3230000),
  (37, 4180000),
  (38, 5380000),
  (39, 6890000),
  (40, 8780000),
  (41, 11200000),
  (42, 14100000),
  (43, 17800000),
  (44, 22300000),
  (45, 30000000),
  (46, 37500000),
  (47, 47500000),
  (48, 60000000),
  (49, 75000000),
  (50, 97500000)
) as levels(level, coins_required)
where catalog.level = levels.level;

alter table tikora.gifter_level_catalog
  add constraint gifter_level_catalog_xp_required_key unique (xp_required);

comment on column tikora.gifter_level_catalog.xp_required is
  'Cumulative gift coins required to reach this gifter level, sourced from the supplied level progression reference.';
comment on column tikora.gifter_progress.xp is
  'Lifetime cumulative gift coins spent by this user while enrolled in the Gifter Level Up Program.';

-- Program participation is explicit. Opting out preserves already earned progress,
-- but new gifts do not add progression or unlock new level badges.
create table if not exists tikora.gifter_program_memberships (
  user_id uuid primary key references tikora.profiles(id) on delete cascade,
  enrolled boolean not null default true,
  enrolled_at timestamptz not null default now(),
  opted_out_at timestamptz,
  updated_at timestamptz not null default now(),
  check (
    (enrolled = true and opted_out_at is null)
    or (enrolled = false and opted_out_at is not null)
  )
);

alter table tikora.gifter_program_memberships enable row level security;
revoke all on tikora.gifter_program_memberships from anon, authenticated;
grant select on tikora.gifter_program_memberships to authenticated;

create policy "users can read their own gifter program membership"
on tikora.gifter_program_memberships for select to authenticated
using ((select auth.uid()) = user_id);

create or replace function tikora.initialize_tikora_gifter_program_membership()
returns trigger
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
begin
  insert into tikora.gifter_program_memberships(user_id, enrolled)
  values (new.id, true)
  on conflict (user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists tikora_initialize_gifter_program_membership on tikora.profiles;
create trigger tikora_initialize_gifter_program_membership
after insert on tikora.profiles
for each row execute function tikora.initialize_tikora_gifter_program_membership();

revoke all on function tikora.initialize_tikora_gifter_program_membership() from public, anon, authenticated;

insert into tikora.gifter_program_memberships(user_id, enrolled, enrolled_at, opted_out_at)
select p.id, true, now(), null
from tikora.profiles p
on conflict (user_id) do nothing;

create or replace function tikora.set_tikora_gifter_program_enrollment(p_enrolled boolean)
returns jsonb
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_user_id uuid := auth.uid();
  v_enrolled boolean;
  v_opted_out_at timestamptz;
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  if p_enrolled is null then raise exception 'Choose whether to enrol in the Gifter Level Up Program'; end if;

  insert into tikora.gifter_program_memberships(user_id, enrolled, enrolled_at, opted_out_at, updated_at)
  values (
    v_user_id,
    p_enrolled,
    case when p_enrolled then now() else now() end,
    case when p_enrolled then null else now() end,
    now()
  )
  on conflict (user_id) do update
  set enrolled = excluded.enrolled,
      enrolled_at = case when excluded.enrolled then now() else tikora.gifter_program_memberships.enrolled_at end,
      opted_out_at = excluded.opted_out_at,
      updated_at = now()
  returning enrolled, opted_out_at
  into v_enrolled, v_opted_out_at;

  return jsonb_build_object(
    'enrolled', v_enrolled,
    'opted_out_at', v_opted_out_at
  );
end;
$$;

revoke all on function tikora.set_tikora_gifter_program_enrollment(boolean) from public, anon;
grant execute on function tikora.set_tikora_gifter_program_enrollment(boolean) to authenticated;

-- Fail closed if an account is opted out or its membership record is missing.
-- This sits below the security-definer gift RPC and prevents any future server
-- function from silently awarding levels to opted-out accounts.
create or replace function tikora.enforce_tikora_gifter_program_enrollment()
returns trigger
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
begin
  if not exists (
    select 1
    from tikora.gifter_program_memberships membership
    where membership.user_id = new.user_id
      and membership.enrolled = true
  ) then
    if tg_op = 'UPDATE' then
      new.xp := old.xp;
    else
      new.xp := 0;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists tikora_enforce_gifter_program_enrollment on tikora.gifter_progress;
create trigger tikora_enforce_gifter_program_enrollment
before insert or update on tikora.gifter_progress
for each row execute function tikora.enforce_tikora_gifter_program_enrollment();

revoke all on function tikora.enforce_tikora_gifter_program_enrollment() from public, anon, authenticated;

-- Reconcile badges after replacing the incorrect placeholder thresholds from migration 010.
delete from tikora.user_gifter_level_badges badge
using tikora.gifter_progress progress
where badge.user_id = progress.user_id
  and not exists (
    select 1 from tikora.gifter_level_catalog catalog
    where catalog.level = badge.level
      and catalog.xp_required <= progress.xp
  );

insert into tikora.user_gifter_level_badges(user_id, level)
select progress.user_id, catalog.level
from tikora.gifter_progress progress
join tikora.gifter_level_catalog catalog
  on catalog.xp_required <= progress.xp
on conflict (user_id, level) do nothing;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'gifter_program_memberships'
  ) then
    alter publication supabase_realtime add table tikora.gifter_program_memberships;
  end if;
end;
$$;
