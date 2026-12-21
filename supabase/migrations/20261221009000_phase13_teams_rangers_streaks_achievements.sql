-- Phase 13: community teams, configurable Rangers programme, streaks and achievement rewards.
begin;

create table if not exists public.tikora_community_teams (
 id uuid primary key default gen_random_uuid(),
 name text not null check(char_length(trim(name)) between 2 and 40),
 slug text not null unique check(slug ~ '^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$'),
 description text not null default '' check(char_length(description)<=500),
 avatar_url text,
 banner_url text,
 created_by uuid not null references public.profiles(id) on delete cascade,
 status text not null default 'active' check(status in ('active','paused','disbanded')),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create table if not exists public.tikora_team_memberships (
 team_id uuid not null references public.tikora_community_teams(id) on delete cascade,
 user_id uuid not null references public.profiles(id) on delete cascade,
 role text not null default 'member' check(role in ('leader','moderator','captain','member')),
 status text not null default 'active' check(status in ('active','left','removed')),
 joined_at timestamptz not null default now(),
 primary key(team_id,user_id)
);
create index if not exists tikora_team_members_user_idx on public.tikora_team_memberships(user_id,status);
create table if not exists public.tikora_team_invitations (
 id uuid primary key default gen_random_uuid(),
 team_id uuid not null references public.tikora_community_teams(id) on delete cascade,
 inviter_id uuid not null references public.profiles(id) on delete cascade,
 invitee_id uuid not null references public.profiles(id) on delete cascade,
 status text not null default 'pending' check(status in ('pending','accepted','declined','cancelled','expired')),
 created_at timestamptz not null default now(),
 responded_at timestamptz,
 unique(team_id,invitee_id,status)
);
create index if not exists tikora_team_invites_inbox_idx on public.tikora_team_invitations(invitee_id,status,created_at desc);

create table if not exists public.tikora_team_competitions (
 id uuid primary key default gen_random_uuid(),
 title text not null check(char_length(trim(title)) between 3 and 100),
 description text not null default '' check(char_length(description)<=1000),
 starts_at timestamptz not null,
 ends_at timestamptz not null,
 status text not null default 'scheduled' check(status in ('scheduled','active','completed','cancelled')),
 created_by uuid not null references public.profiles(id),
 created_at timestamptz not null default now(),
 check(ends_at>starts_at)
);
create table if not exists public.tikora_team_competition_entries (
 competition_id uuid not null references public.tikora_team_competitions(id) on delete cascade,
 team_id uuid not null references public.tikora_community_teams(id) on delete cascade,
 score bigint not null default 0 check(score>=0),
 rank integer,
 updated_at timestamptz not null default now(),
 primary key(competition_id,team_id)
);
create table if not exists public.tikora_team_competition_score_events (
 id uuid primary key default gen_random_uuid(),
 competition_id uuid not null references public.tikora_team_competitions(id) on delete cascade,
 team_id uuid not null references public.tikora_community_teams(id) on delete cascade,
 source_event_id text not null,
 points bigint not null check(points between 0 and 1000000),
 created_at timestamptz not null default now(),
 unique(competition_id,source_event_id)
);
create table if not exists public.tikora_team_powerup_events (
 id uuid primary key default gen_random_uuid(),
 competition_id uuid references public.tikora_team_competitions(id) on delete set null,
 team_id uuid not null references public.tikora_community_teams(id) on delete cascade,
 battle_id uuid not null,
 powerup_key text not null,
 source_event_id text not null,
 applied_at timestamptz not null default now(),
 unique(battle_id,source_event_id)
);

alter table public.tikora_community_teams enable row level security;
alter table public.tikora_team_memberships enable row level security;
alter table public.tikora_team_invitations enable row level security;
alter table public.tikora_team_competitions enable row level security;
alter table public.tikora_team_competition_entries enable row level security;
alter table public.tikora_team_powerup_events enable row level security;
alter table public.tikora_team_competition_score_events enable row level security;
revoke all on public.tikora_community_teams,public.tikora_team_memberships,public.tikora_team_invitations,
 public.tikora_team_competitions,public.tikora_team_competition_entries,public.tikora_team_powerup_events,public.tikora_team_competition_score_events from public,anon,authenticated;
grant select on public.tikora_community_teams,public.tikora_team_memberships,public.tikora_team_invitations,
 public.tikora_team_competitions,public.tikora_team_competition_entries to authenticated;
create policy tikora_teams_visible on public.tikora_community_teams for select to authenticated using(status='active');
create policy tikora_team_members_visible on public.tikora_team_memberships for select to authenticated using(status='active');
create policy tikora_team_invites_owner_read on public.tikora_team_invitations for select to authenticated using(invitee_id=(select auth.uid()) or inviter_id=(select auth.uid()));
create policy tikora_competitions_visible on public.tikora_team_competitions for select to authenticated using(status<>'cancelled');
create policy tikora_competition_entries_visible on public.tikora_team_competition_entries for select to authenticated using(true);

create or replace function public.tikora_create_community_team(p_name text,p_slug text,p_description text default '')
returns uuid language plpgsql security definer set search_path='' as $$
declare v_team uuid;
begin
 if auth.uid() is null then raise exception 'Sign in required'; end if;
 if char_length(trim(coalesce(p_name,''))) not between 2 and 40 then raise exception 'Team name must be 2–40 characters'; end if;
 if p_slug !~ '^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$' then raise exception 'Use a 3–40 character lowercase team slug'; end if;
 insert into public.tikora_community_teams(name,slug,description,created_by)
 values(trim(p_name),p_slug,coalesce(p_description,''),auth.uid()) returning id into v_team;
 insert into public.tikora_team_memberships(team_id,user_id,role) values(v_team,auth.uid(),'leader');
 return v_team;
end $$;
revoke all on function public.tikora_create_community_team(text,text,text) from public,anon;
grant execute on function public.tikora_create_community_team(text,text,text) to authenticated;

create or replace function public.tikora_invite_team_member(p_team_id uuid,p_invitee uuid)
returns uuid language plpgsql security definer set search_path='' as $$
declare v_id uuid;
begin
 if auth.uid() is null then raise exception 'Sign in required'; end if;
 if p_invitee=auth.uid() then raise exception 'You cannot invite yourself'; end if;
 if not exists(select 1 from public.tikora_team_memberships where team_id=p_team_id and user_id=auth.uid() and status='active' and role in ('leader','moderator','captain')) then raise exception 'Team invitation permission required'; end if;
 if not exists(select 1 from public.profiles where id=p_invitee) then raise exception 'Account not found'; end if;
 if exists(select 1 from public.tikora_team_memberships where team_id=p_team_id and user_id=p_invitee and status='active') then raise exception 'Already a team member'; end if;
 insert into public.tikora_team_invitations(team_id,inviter_id,invitee_id)
 values(p_team_id,auth.uid(),p_invitee) returning id into v_id;
 return v_id;
end $$;
revoke all on function public.tikora_invite_team_member(uuid,uuid) from public,anon;
grant execute on function public.tikora_invite_team_member(uuid,uuid) to authenticated;

create or replace function public.tikora_respond_team_invitation(p_invitation_id uuid,p_accept boolean)
returns boolean language plpgsql security definer set search_path='' as $$
declare v_inv public.tikora_team_invitations%rowtype; v_count integer;
begin
 if auth.uid() is null then raise exception 'Sign in required'; end if;
 select * into v_inv from public.tikora_team_invitations where id=p_invitation_id and invitee_id=auth.uid() and status='pending' for update;
 if not found then raise exception 'Pending invitation not found'; end if;
 if p_accept then
  select count(*) into v_count from public.tikora_team_memberships where team_id=v_inv.team_id and status='active';
  if v_count>=100 then raise exception 'Team membership limit reached'; end if;
  insert into public.tikora_team_memberships(team_id,user_id,role,status) values(v_inv.team_id,auth.uid(),'member','active')
  on conflict(team_id,user_id) do update set status='active',role='member',joined_at=now();
 end if;
 update public.tikora_team_invitations set status=case when p_accept then 'accepted' else 'declined' end,responded_at=now() where id=p_invitation_id;
 return true;
end $$;
revoke all on function public.tikora_respond_team_invitation(uuid,boolean) from public,anon;
grant execute on function public.tikora_respond_team_invitation(uuid,boolean) to authenticated;

create or replace function public.tikora_manage_team_member(p_team_id uuid,p_user_id uuid,p_action text,p_role text default 'member')
returns boolean language plpgsql security definer set search_path='' as $$
declare v_actor_role text; v_target_role text;
begin
 if auth.uid() is null then raise exception 'Sign in required'; end if;
 select role into v_actor_role from public.tikora_team_memberships where team_id=p_team_id and user_id=auth.uid() and status='active' for update;
 if v_actor_role not in ('leader','moderator') then raise exception 'Team management permission required'; end if;
 select role into v_target_role from public.tikora_team_memberships where team_id=p_team_id and user_id=p_user_id and status='active' for update;
 if not found then raise exception 'Active team member not found'; end if;
 if v_target_role='leader' then raise exception 'Team leader cannot be removed or demoted here'; end if;
 if v_actor_role='moderator' and v_target_role in ('moderator','captain') then raise exception 'Only the team leader can manage moderators and captains'; end if;
 if p_action='remove' then update public.tikora_team_memberships set status='removed' where team_id=p_team_id and user_id=p_user_id;
 elsif p_action='set_role' and v_actor_role='leader' and p_role in ('moderator','captain','member') then update public.tikora_team_memberships set role=p_role where team_id=p_team_id and user_id=p_user_id;
 else raise exception 'Invalid team membership action or permission'; end if;
 return true;
end $$;
revoke all on function public.tikora_manage_team_member(uuid,uuid,text,text) from public,anon;
grant execute on function public.tikora_manage_team_member(uuid,uuid,text,text) to authenticated;

create or replace function public.tikora_leave_community_team(p_team_id uuid)
returns boolean language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null then raise exception 'Sign in required'; end if;
 if exists(select 1 from public.tikora_team_memberships where team_id=p_team_id and user_id=auth.uid() and role='leader' and status='active') then raise exception 'Transfer team leadership before leaving'; end if;
 update public.tikora_team_memberships set status='left' where team_id=p_team_id and user_id=auth.uid() and status='active';
 return found;
end $$;
revoke all on function public.tikora_leave_community_team(uuid) from public,anon;
grant execute on function public.tikora_leave_community_team(uuid) to authenticated;

-- Rangers rules remain inactive until the project owner approves and an administrator publishes them.
create table if not exists public.tikora_rangers_programme_config (
 id boolean primary key default true check(id),
 enabled boolean not null default false,
 eligibility_rules jsonb not null default '{}'::jsonb,
 responsibilities jsonb not null default '[]'::jsonb,
 progression_rules jsonb not null default '[]'::jsonb,
 reward_rules jsonb not null default '[]'::jsonb,
 rules_version integer not null default 1,
 approved_by uuid references auth.users(id),
 approved_at timestamptz,
 updated_at timestamptz not null default now()
);
insert into public.tikora_rangers_programme_config(id) values(true) on conflict(id) do nothing;
create table if not exists public.tikora_rangers_applications (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references public.profiles(id) on delete cascade,
 statement text not null check(char_length(trim(statement)) between 30 and 2000),
 status text not null default 'pending' check(status in ('pending','approved','rejected','withdrawn')),
 reviewer_id uuid references auth.users(id),
 review_note text,
 created_at timestamptz not null default now(),
 reviewed_at timestamptz
);
create table if not exists public.tikora_rangers_memberships (
 user_id uuid primary key references public.profiles(id) on delete cascade,
 role text not null default 'ranger' check(role in ('ranger','senior_ranger','lead_ranger','coordinator')),
 status text not null default 'active' check(status in ('active','suspended','ended')),
 joined_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
alter table public.tikora_rangers_programme_config enable row level security;
alter table public.tikora_rangers_applications enable row level security;
alter table public.tikora_rangers_memberships enable row level security;
revoke all on public.tikora_rangers_programme_config,public.tikora_rangers_applications,public.tikora_rangers_memberships from public,anon,authenticated;
grant select on public.tikora_rangers_programme_config,public.tikora_rangers_applications,public.tikora_rangers_memberships to authenticated;
create policy tikora_rangers_config_read on public.tikora_rangers_programme_config for select to authenticated using(enabled=true);
create policy tikora_rangers_application_owner_read on public.tikora_rangers_applications for select to authenticated using(user_id=(select auth.uid()));
create policy tikora_rangers_membership_read on public.tikora_rangers_memberships for select to authenticated using(status='active');

create or replace function public.tikora_apply_rangers(p_statement text)
returns uuid language plpgsql security definer set search_path='' as $$
declare v_id uuid;
begin
 if auth.uid() is null then raise exception 'Sign in required'; end if;
 if not exists(select 1 from public.tikora_rangers_programme_config where id=true and enabled=true) then raise exception 'Rangers applications are not open; programme rules await owner approval'; end if;
 if char_length(trim(coalesce(p_statement,''))) not between 30 and 2000 then raise exception 'Application statement must be 30–2000 characters'; end if;
 if exists(select 1 from public.tikora_rangers_applications where user_id=auth.uid() and status='pending') then raise exception 'You already have a pending Rangers application'; end if;
 insert into public.tikora_rangers_applications(user_id,statement) values(auth.uid(),trim(p_statement)) returning id into v_id;
 return v_id;
end $$;
revoke all on function public.tikora_apply_rangers(text) from public,anon;
grant execute on function public.tikora_apply_rangers(text) to authenticated;

-- Streaks are calculated from immutable activity events; client timestamps are never trusted.
create table if not exists public.tikora_streak_events (
 id uuid primary key default gen_random_uuid(),
 actor_id uuid not null references public.profiles(id) on delete cascade,
 partner_id uuid references public.profiles(id) on delete cascade,
 streak_type text not null check(streak_type in ('friendship','live','messaging','community')),
 event_key text not null,
 occurred_at timestamptz not null default now(),
 unique(actor_id,partner_id,streak_type,event_key)
);
create table if not exists public.tikora_streaks (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references public.profiles(id) on delete cascade,
 partner_id uuid references public.profiles(id) on delete cascade,
 streak_type text not null check(streak_type in ('friendship','live','messaging','community')),
 current_count integer not null default 0 check(current_count>=0),
 longest_count integer not null default 0 check(longest_count>=0),
 last_activity_date date,
 updated_at timestamptz not null default now(),
 unique nulls not distinct(owner_id,partner_id,streak_type)
);
alter table public.tikora_streak_events enable row level security;
alter table public.tikora_streaks enable row level security;
revoke all on public.tikora_streak_events,public.tikora_streaks from public,anon,authenticated;
grant select on public.tikora_streaks to authenticated;
create policy tikora_streak_owner_read on public.tikora_streaks for select to authenticated using(owner_id=(select auth.uid()) or partner_id=(select auth.uid()));

create or replace function public.tikora_record_streak_activity(p_actor_id uuid,p_partner_id uuid,p_streak_type text,p_event_key text)
returns integer language plpgsql security definer set search_path='' as $$
declare v_today date:=(now() at time zone 'utc')::date; v_current integer; v_inserted integer;
begin
 if p_actor_id is null or not exists(select 1 from public.profiles where id=p_actor_id) then raise exception 'Valid activity owner required'; end if;
 if p_streak_type not in ('friendship','live','messaging','community') then raise exception 'Invalid streak type'; end if;
 if p_event_key is null or char_length(p_event_key) not between 1 and 160 then raise exception 'Invalid activity event'; end if;
 if p_partner_id is not null and not exists(select 1 from public.profiles where id=p_partner_id) then raise exception 'Partner not found'; end if;
 insert into public.tikora_streak_events(actor_id,partner_id,streak_type,event_key) values(p_actor_id,p_partner_id,p_streak_type,p_event_key) on conflict do nothing;
 get diagnostics v_inserted = row_count;
 if v_inserted=0 then select current_count into v_current from public.tikora_streaks where owner_id=p_actor_id and partner_id is not distinct from p_partner_id and streak_type=p_streak_type; return coalesce(v_current,0); end if;
 insert into public.tikora_streaks(owner_id,partner_id,streak_type,current_count,longest_count,last_activity_date)
 values(p_actor_id,p_partner_id,p_streak_type,1,1,v_today)
 on conflict(owner_id,partner_id,streak_type) do update set
  current_count=case when tikora_streaks.last_activity_date=v_today then tikora_streaks.current_count
    when tikora_streaks.last_activity_date=v_today-1 then tikora_streaks.current_count+1 else 1 end,
  longest_count=greatest(tikora_streaks.longest_count,case when tikora_streaks.last_activity_date=v_today then tikora_streaks.current_count
    when tikora_streaks.last_activity_date=v_today-1 then tikora_streaks.current_count+1 else 1 end),
  last_activity_date=v_today,updated_at=now()
 returning current_count into v_current;
 return v_current;
end $$;
revoke all on function public.tikora_record_streak_activity(uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function public.tikora_record_streak_activity(uuid,uuid,text,text) to service_role;

create table if not exists public.tikora_achievement_catalog (
 achievement_key text primary key,
 category text not null check(category in ('social','creator','live','team','community','streak')),
 title text not null,
 description text not null,
 metric_key text not null,
 target_value integer not null check(target_value>0),
 reward_key text,
 active boolean not null default true
);
create table if not exists public.tikora_user_achievements (
 user_id uuid not null references public.profiles(id) on delete cascade,
 achievement_key text not null references public.tikora_achievement_catalog(achievement_key),
 progress_value integer not null default 0 check(progress_value>=0),
 earned_at timestamptz,
 updated_at timestamptz not null default now(),
 primary key(user_id,achievement_key)
);
create table if not exists public.tikora_reward_ledger (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references public.profiles(id) on delete cascade,
 reward_key text not null,
 source_type text not null check(source_type in ('achievement','team_competition','rangers','admin_adjustment')),
 source_id text not null,
 status text not null default 'granted' check(status in ('granted','revoked')),
 metadata jsonb not null default '{}'::jsonb,
 created_at timestamptz not null default now(),
 unique(user_id,source_type,source_id,reward_key)
);
alter table public.tikora_achievement_catalog enable row level security;
alter table public.tikora_user_achievements enable row level security;
alter table public.tikora_reward_ledger enable row level security;
revoke all on public.tikora_achievement_catalog,public.tikora_user_achievements,public.tikora_reward_ledger from public,anon,authenticated;
grant select on public.tikora_achievement_catalog,public.tikora_user_achievements,public.tikora_reward_ledger to authenticated;
create policy tikora_achievement_catalog_read on public.tikora_achievement_catalog for select to authenticated using(active=true);
create policy tikora_user_achievement_owner_read on public.tikora_user_achievements for select to authenticated using(user_id=(select auth.uid()));
create policy tikora_reward_owner_read on public.tikora_reward_ledger for select to authenticated using(user_id=(select auth.uid()));

insert into public.tikora_achievement_catalog(achievement_key,category,title,description,metric_key,target_value,reward_key) values
 ('team_joiner','team','Team Player','Join an active community team.','team_memberships',1,'team_player_badge'),
 ('team_captain','team','Captain','Lead a community team.','teams_led',1,'captain_badge'),
 ('streak_3','streak','Three-Day Spark','Maintain a three-day activity streak.','best_streak',3,'spark_badge'),
 ('streak_7','streak','Week Strong','Maintain a seven-day activity streak.','best_streak',7,'week_strong_badge'),
 ('community_100','community','Community Builder','Reach 100 verified community activities.','community_events',100,'community_builder_badge')
on conflict(achievement_key) do nothing;

create or replace function public.tikora_refresh_team_achievement_progress()
returns integer language plpgsql security definer set search_path='' as $$
declare v_user uuid:=auth.uid(); v_teams integer; v_led integer; v_streak integer; v_count integer:=0; r record; v_value integer;
begin
 if v_user is null then raise exception 'Sign in required'; end if;
 select count(*) into v_teams from public.tikora_team_memberships where user_id=v_user and status='active';
 select count(*) into v_led from public.tikora_team_memberships where user_id=v_user and status='active' and role='leader';
 select coalesce(max(longest_count),0) into v_streak from public.tikora_streaks where owner_id=v_user;
 for r in select * from public.tikora_achievement_catalog where active loop
  v_value:=case r.metric_key when 'team_memberships' then v_teams when 'teams_led' then v_led when 'best_streak' then v_streak else 0 end;
  insert into public.tikora_user_achievements(user_id,achievement_key,progress_value,earned_at)
  values(v_user,r.achievement_key,least(v_value,r.target_value),case when v_value>=r.target_value then now() else null end)
  on conflict(user_id,achievement_key) do update set progress_value=excluded.progress_value,
   earned_at=case when excluded.progress_value>=r.target_value then coalesce(tikora_user_achievements.earned_at,now()) else null end,
   updated_at=now();
  if v_value>=r.target_value and r.reward_key is not null then
   insert into public.tikora_reward_ledger(user_id,reward_key,source_type,source_id)
   values(v_user,r.reward_key,'achievement',r.achievement_key) on conflict do nothing;
  end if;
  v_count:=v_count+1;
 end loop;
 return v_count;
end $$;
revoke all on function public.tikora_refresh_team_achievement_progress() from public,anon;
grant execute on function public.tikora_refresh_team_achievement_progress() to authenticated;

-- All privileged review, scoring and reward writes are server-side/admin-only.
create or replace function public.tikora_admin_get_rangers_config()
returns table(enabled boolean,eligibility_rules jsonb,responsibilities jsonb,progression_rules jsonb,reward_rules jsonb,rules_version integer,approved_at timestamptz)
language plpgsql stable security definer set search_path='' set row_security=off as $$
begin
 perform public.require_tikora_admin();
 return query select c.enabled,c.eligibility_rules,c.responsibilities,c.progression_rules,c.reward_rules,c.rules_version,c.approved_at
 from public.tikora_rangers_programme_config c where c.id=true;
end $$;
revoke all on function public.tikora_admin_get_rangers_config() from public,anon;
grant execute on function public.tikora_admin_get_rangers_config() to authenticated;

create or replace function public.tikora_admin_list_rangers_applications(p_status text default 'pending')
returns table(id uuid,user_id uuid,statement text,status text,created_at timestamptz,review_note text)
language plpgsql stable security definer set search_path='' set row_security=off as $$
begin
 perform public.require_tikora_admin();
 return query select a.id,a.user_id,a.statement,a.status,a.created_at,a.review_note
 from public.tikora_rangers_applications a where p_status='all' or a.status=p_status order by a.created_at;
end $$;
revoke all on function public.tikora_admin_list_rangers_applications(text) from public,anon;
grant execute on function public.tikora_admin_list_rangers_applications(text) to authenticated;

create or replace function public.tikora_admin_review_rangers(p_application_id uuid,p_approve boolean,p_role text default 'ranger',p_note text default null)
returns boolean language plpgsql security definer set search_path='' set row_security=off as $$
declare v_app public.tikora_rangers_applications%rowtype;
begin
 perform public.require_tikora_admin();
 if p_role not in ('ranger','senior_ranger','lead_ranger','coordinator') then raise exception 'Invalid Rangers role'; end if;
 select * into v_app from public.tikora_rangers_applications where id=p_application_id and status='pending' for update;
 if not found then raise exception 'Pending application not found'; end if;
 update public.tikora_rangers_applications set status=case when p_approve then 'approved' else 'rejected' end,
 reviewer_id=auth.uid(),review_note=left(coalesce(p_note,''),1000),reviewed_at=now() where id=p_application_id;
 if p_approve then insert into public.tikora_rangers_memberships(user_id,role,status) values(v_app.user_id,p_role,'active')
  on conflict(user_id) do update set role=excluded.role,status='active',updated_at=now(); end if;
 return true;
end $$;
revoke all on function public.tikora_admin_review_rangers(uuid,boolean,text,text) from public,anon;
grant execute on function public.tikora_admin_review_rangers(uuid,boolean,text,text) to authenticated;

create or replace function public.tikora_admin_publish_rangers_rules(p_enabled boolean,p_eligibility jsonb,p_responsibilities jsonb,p_progression jsonb,p_rewards jsonb)
returns boolean language plpgsql security definer set search_path='' set row_security=off as $$
begin
 perform public.require_tikora_admin();
 if jsonb_typeof(p_eligibility)<>'object' or jsonb_typeof(p_responsibilities)<>'array' or jsonb_typeof(p_progression)<>'array' or jsonb_typeof(p_rewards)<>'array' then raise exception 'Rangers rules must use the documented object/array formats'; end if;
 update public.tikora_rangers_programme_config set enabled=p_enabled,eligibility_rules=p_eligibility,
 responsibilities=p_responsibilities,progression_rules=p_progression,reward_rules=p_rewards,
 rules_version=rules_version+1,approved_by=auth.uid(),approved_at=now(),updated_at=now() where id=true;
 return true;
end $$;
revoke all on function public.tikora_admin_publish_rangers_rules(boolean,jsonb,jsonb,jsonb,jsonb) from public,anon;
grant execute on function public.tikora_admin_publish_rangers_rules(boolean,jsonb,jsonb,jsonb,jsonb) to authenticated;

create or replace function public.tikora_admin_record_team_score(p_competition_id uuid,p_team_id uuid,p_points bigint,p_source_event_id text)
returns bigint language plpgsql security definer set search_path='' set row_security=off as $$
declare v_score bigint; v_inserted integer;
begin
 perform public.require_tikora_admin();
 if p_points<0 or p_points>1000000 or char_length(coalesce(p_source_event_id,'')) not between 1 and 160 then raise exception 'Invalid competition score event'; end if;
 if not exists(select 1 from public.tikora_team_competitions where id=p_competition_id and status='active' and now() between starts_at and ends_at) then raise exception 'Competition is not active'; end if;
 insert into public.tikora_team_competition_score_events(competition_id,team_id,source_event_id,points)
 values(p_competition_id,p_team_id,p_source_event_id,p_points) on conflict(competition_id,source_event_id) do nothing;
 get diagnostics v_inserted = row_count;
 if v_inserted=0 then select score into v_score from public.tikora_team_competition_entries where competition_id=p_competition_id and team_id=p_team_id; return coalesce(v_score,0); end if;
 insert into public.tikora_team_competition_entries(competition_id,team_id,score)
 values(p_competition_id,p_team_id,p_points)
 on conflict(competition_id,team_id) do update set score=tikora_team_competition_entries.score+excluded.score,updated_at=now()
 returning score into v_score;
 return v_score;
end $$;
revoke all on function public.tikora_admin_record_team_score(uuid,uuid,bigint,text) from public,anon;
grant execute on function public.tikora_admin_record_team_score(uuid,uuid,bigint,text) to authenticated;

commit;
