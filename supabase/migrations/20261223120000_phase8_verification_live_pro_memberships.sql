-- TIKORA Phase 8: independent account verification and LIVE PRO membership.
-- Additive migration: preserves legacy creator verification and legacy LIVE PRO badge data.
begin;

create table if not exists public.account_verification_applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  category text not null check (category in ('identity','creator','celebrity','business','brand','organisation')),
  legal_name text,
  public_name text,
  website_url text,
  statement text not null default '' check (char_length(statement) <= 2000),
  evidence_object_paths text[] not null default '{}',
  status text not null default 'pending'
    check (status in ('pending','needs_information','approved','rejected','withdrawn','revoked')),
  reviewer_note text not null default '' check (char_length(reviewer_note) <= 2000),
  submitted_at timestamptz not null default now(),
  reviewed_at timestamptz,
  expires_at timestamptz,
  updated_at timestamptz not null default now(),
  check (cardinality(evidence_object_paths) <= 20),
  check (website_url is null or (website_url ~ '^https://[^[:space:]]+$' and char_length(website_url) <= 500))
);
create unique index if not exists account_verification_one_open_application_idx
  on public.account_verification_applications(user_id)
  where status in ('pending','needs_information');

create table if not exists public.account_verification_badges (
  user_id uuid not null references public.profiles(id) on delete cascade,
  category text not null check (category in ('identity','creator','celebrity','business','brand','organisation')),
  application_id uuid references public.account_verification_applications(id) on delete set null,
  verified_at timestamptz not null default now(),
  expires_at timestamptz,
  public_label text not null default '' check (char_length(public_label) <= 80),
  primary key (user_id, category)
);
create index if not exists account_verification_badges_expiry_idx
  on public.account_verification_badges(expires_at);

create table if not exists public.account_verification_appeals (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.account_verification_applications(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  reason text not null check (char_length(reason) between 10 and 2000),
  status text not null default 'pending' check (status in ('pending','accepted','denied')),
  reviewer_note text not null default '' check (char_length(reviewer_note) <= 2000),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);
create unique index if not exists account_verification_one_pending_appeal_idx
  on public.account_verification_appeals(application_id) where status = 'pending';

create table if not exists public.live_pro_tiers (
  tier_key text primary key check (tier_key in ('starter','advanced','elite','enterprise')),
  display_name text not null,
  description text not null default '',
  entitlements jsonb not null default '{}'::jsonb,
  active boolean not null default true,
  sort_order integer not null unique
);
insert into public.live_pro_tiers(tier_key,display_name,description,entitlements,sort_order) values
 ('starter','LIVE PRO Starter','Professional broadcaster tools.','{"analytics":"basic","production_tools":true}',1),
 ('advanced','LIVE PRO Advanced','Enhanced production and analytics.','{"analytics":"advanced","production_tools":true,"broadcast_controls":"advanced"}',2),
 ('elite','LIVE PRO Elite','Advanced broadcast management.','{"analytics":"premium","production_tools":true,"broadcast_controls":"elite","priority_support":true}',3),
 ('enterprise','LIVE PRO Enterprise','Highest-level professional broadcasting capabilities.','{"analytics":"enterprise","production_tools":true,"broadcast_controls":"enterprise","priority_support":true,"team_management":true}',4)
on conflict (tier_key) do update set
 display_name=excluded.display_name, description=excluded.description,
 entitlements=excluded.entitlements, sort_order=excluded.sort_order;

create table if not exists public.live_pro_applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  requested_tier text not null references public.live_pro_tiers(tier_key),
  experience_summary text not null default '' check (char_length(experience_summary) <= 3000),
  channel_url text,
  audience_size integer check (audience_size is null or audience_size >= 0),
  status text not null default 'pending'
    check (status in ('pending','needs_information','approved','rejected','withdrawn')),
  reviewer_note text not null default '' check (char_length(reviewer_note) <= 2000),
  submitted_at timestamptz not null default now(),
  reviewed_at timestamptz,
  updated_at timestamptz not null default now(),
  check (channel_url is null or (channel_url ~ '^https://[^[:space:]]+$' and char_length(channel_url) <= 500))
);
create unique index if not exists live_pro_one_open_application_idx
  on public.live_pro_applications(user_id)
  where status in ('pending','needs_information');

create table if not exists public.live_pro_memberships (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  tier_key text not null references public.live_pro_tiers(tier_key),
  application_id uuid references public.live_pro_applications(id) on delete set null,
  status text not null default 'active'
    check (status in ('active','expired','suspended','cancelled')),
  starts_at timestamptz not null default now(),
  ends_at timestamptz,
  auto_renew boolean not null default false,
  granted_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at is null or ends_at > starts_at)
);
create unique index if not exists live_pro_one_current_membership_idx
  on public.live_pro_memberships(user_id)
  where status = 'active';

create table if not exists public.live_pro_appeals (
  id uuid primary key default gen_random_uuid(),
  membership_id uuid not null references public.live_pro_memberships(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  reason text not null check (char_length(reason) between 10 and 2000),
  status text not null default 'pending' check (status in ('pending','accepted','denied')),
  reviewer_note text not null default '' check (char_length(reviewer_note) <= 2000),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);
create unique index if not exists live_pro_one_pending_appeal_idx
  on public.live_pro_appeals(membership_id) where status = 'pending';

create table if not exists public.live_pro_membership_events (
  id uuid primary key default gen_random_uuid(),
  membership_id uuid references public.live_pro_memberships(id) on delete set null,
  user_id uuid not null references public.profiles(id) on delete cascade,
  actor_user_id uuid references auth.users(id) on delete set null,
  event_type text not null check (event_type in ('approved','renewed','upgraded','downgraded','suspended','reinstated','expired','cancelled','appeal_accepted','appeal_denied')),
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- Sensitive workflow tables are never directly writable by clients.
do $$
declare t text;
begin
  foreach t in array array[
    'account_verification_applications','account_verification_appeals',
    'live_pro_applications','live_pro_memberships','live_pro_appeals','live_pro_membership_events'
  ] loop
    execute format('alter table public.%I enable row level security',t);
    execute format('revoke all on public.%I from anon, authenticated',t);
    execute format('grant all on public.%I to service_role',t);
  end loop;
end $$;

alter table public.account_verification_badges enable row level security;
revoke all on public.account_verification_badges from anon, authenticated;
grant select on public.account_verification_badges to anon, authenticated;
grant all on public.account_verification_badges to service_role;
drop policy if exists "verification badges are public read only" on public.account_verification_badges;
create policy "verification badges are public read only"
  on public.account_verification_badges for select to anon, authenticated
  using (expires_at is null or expires_at > now());

alter table public.live_pro_tiers enable row level security;
revoke all on public.live_pro_tiers from anon, authenticated;
grant select on public.live_pro_tiers to anon, authenticated;
grant all on public.live_pro_tiers to service_role;
drop policy if exists "active LIVE PRO tiers are public read only" on public.live_pro_tiers;
create policy "active LIVE PRO tiers are public read only"
  on public.live_pro_tiers for select to anon, authenticated using (active);

-- Submission RPCs create records as the authenticated owner. Evidence paths must
-- be storage object keys, not arbitrary external URLs or client-supplied identities.
create or replace function public.submit_account_verification_application(
  p_category text,
  p_statement text default '',
  p_legal_name text default null,
  p_public_name text default null,
  p_website_url text default null,
  p_evidence_object_paths text[] default '{}'
) returns uuid
language plpgsql security definer set search_path = '' set row_security = off
as $$
declare v_user uuid := auth.uid(); v_id uuid;
begin
  if v_user is null then raise exception 'Authentication required'; end if;
  if p_category not in ('identity','creator','celebrity','business','brand','organisation') then
    raise exception 'Unsupported verification category';
  end if;
  if char_length(coalesce(p_statement,'')) > 2000 or cardinality(coalesce(p_evidence_object_paths,'{}')) > 20 then
    raise exception 'Application content exceeds allowed limits';
  end if;
  if exists (select 1 from public.account_verification_badges b where b.user_id=v_user and b.category=p_category and (b.expires_at is null or b.expires_at>now())) then
    raise exception 'This verification category is already active';
  end if;
  if exists (select 1 from public.account_verification_applications a where a.user_id=v_user and a.status in ('pending','needs_information')) then
    raise exception 'An open verification application already exists';
  end if;
  if exists (select 1 from unnest(coalesce(p_evidence_object_paths,'{}')) x where x !~ ('^' || v_user::text || '/[^/].*$') or x ~ '(^|/)\.\.?(/|$)') then
    raise exception 'Evidence must use private object paths belonging to your account';
  end if;
  if p_website_url is not null and (p_website_url !~ '^https://[^[:space:]]+$' or char_length(p_website_url)>500) then
    raise exception 'Website must be a valid HTTPS URL';
  end if;
  insert into public.account_verification_applications(user_id,category,statement,legal_name,public_name,website_url,evidence_object_paths)
  values(v_user,p_category,coalesce(p_statement,''),nullif(trim(p_legal_name),''),nullif(trim(p_public_name),''),p_website_url,coalesce(p_evidence_object_paths,'{}'))
  returning id into v_id;
  return v_id;
end $$;
revoke all on function public.submit_account_verification_application(text,text,text,text,text,text[]) from public,anon;
grant execute on function public.submit_account_verification_application(text,text,text,text,text,text[]) to authenticated;

create or replace function public.submit_live_pro_application(
  p_requested_tier text,
  p_experience_summary text default '',
  p_channel_url text default null,
  p_audience_size integer default null
) returns uuid
language plpgsql security definer set search_path = '' set row_security = off
as $$
declare v_user uuid := auth.uid(); v_id uuid;
begin
  if v_user is null then raise exception 'Authentication required'; end if;
  if not exists(select 1 from public.live_pro_tiers where tier_key=p_requested_tier and active) then
    raise exception 'Choose an available LIVE PRO membership level';
  end if;
  if char_length(coalesce(p_experience_summary,''))>3000 or (p_audience_size is not null and p_audience_size<0) then
    raise exception 'Application details are invalid';
  end if;
  if p_channel_url is not null and (p_channel_url !~ '^https://[^[:space:]]+$' or char_length(p_channel_url)>500) then
    raise exception 'Channel URL must be a valid HTTPS URL';
  end if;
  if exists(select 1 from public.live_pro_applications where user_id=v_user and status in ('pending','needs_information')) then
    raise exception 'An open LIVE PRO application already exists';
  end if;
  insert into public.live_pro_applications(user_id,requested_tier,experience_summary,channel_url,audience_size)
  values(v_user,p_requested_tier,coalesce(p_experience_summary,''),p_channel_url,p_audience_size)
  returning id into v_id;
  return v_id;
end $$;
revoke all on function public.submit_live_pro_application(text,text,text,integer) from public,anon;
grant execute on function public.submit_live_pro_application(text,text,text,integer) to authenticated;

create or replace function public.submit_account_verification_appeal(p_application_id uuid,p_reason text)
returns uuid language plpgsql security definer set search_path = '' set row_security = off
as $$
declare v_user uuid:=auth.uid(); v_id uuid;
begin
  if v_user is null then raise exception 'Authentication required'; end if;
  if char_length(coalesce(p_reason,'')) not between 10 and 2000 then raise exception 'Appeal reason must be 10 to 2000 characters'; end if;
  if not exists(select 1 from public.account_verification_applications where id=p_application_id and user_id=v_user and status in ('rejected','revoked')) then
    raise exception 'Only your rejected or revoked application can be appealed';
  end if;
  insert into public.account_verification_appeals(application_id,user_id,reason) values(p_application_id,v_user,trim(p_reason)) returning id into v_id;
  return v_id;
end $$;
revoke all on function public.submit_account_verification_appeal(uuid,text) from public,anon;
grant execute on function public.submit_account_verification_appeal(uuid,text) to authenticated;

create or replace function public.submit_live_pro_appeal(p_membership_id uuid,p_reason text)
returns uuid language plpgsql security definer set search_path = '' set row_security = off
as $$
declare v_user uuid:=auth.uid(); v_id uuid;
begin
  if v_user is null then raise exception 'Authentication required'; end if;
  if char_length(coalesce(p_reason,'')) not between 10 and 2000 then raise exception 'Appeal reason must be 10 to 2000 characters'; end if;
  if not exists(select 1 from public.live_pro_memberships where id=p_membership_id and user_id=v_user and status='suspended') then
    raise exception 'Only your suspended LIVE PRO membership can be appealed';
  end if;
  insert into public.live_pro_appeals(membership_id,user_id,reason) values(p_membership_id,v_user,trim(p_reason)) returning id into v_id;
  return v_id;
end $$;
revoke all on function public.submit_live_pro_appeal(uuid,text) from public,anon;
grant execute on function public.submit_live_pro_appeal(uuid,text) to authenticated;

-- Administrative review functions use the repository's established admin gate.
create or replace function public.admin_review_account_verification(
  p_application_id uuid,p_status text,p_reviewer_note text default '',p_expiry timestamptz default null
) returns boolean language plpgsql security definer set search_path = '' set row_security = off
as $$
declare v_app public.account_verification_applications%rowtype;
begin
  perform public.require_tikora_admin();
  if p_status not in ('needs_information','approved','rejected') or char_length(coalesce(p_reviewer_note,''))>2000 then raise exception 'Invalid review decision'; end if;
  select * into v_app from public.account_verification_applications where id=p_application_id for update;
  if not found or v_app.status not in ('pending','needs_information') then raise exception 'Application is not reviewable'; end if;
  update public.account_verification_applications set status=p_status,reviewer_note=trim(coalesce(p_reviewer_note,'')),reviewed_at=now(),expires_at=p_expiry,updated_at=now() where id=p_application_id;
  if p_status='approved' then
    insert into public.account_verification_badges(user_id,category,application_id,expires_at,public_label)
    values(v_app.user_id,v_app.category,v_app.id,p_expiry,coalesce(v_app.public_name,''))
    on conflict(user_id,category) do update set application_id=excluded.application_id,verified_at=now(),expires_at=excluded.expires_at,public_label=excluded.public_label;
  end if;
  insert into public.tikora_admin_audit_log(actor_user_id,action,target_user_id,details)
  values(auth.uid(),'account_verification_'||p_status,v_app.user_id,jsonb_build_object('application_id',p_application_id,'category',v_app.category,'note',p_reviewer_note));
  return true;
end $$;
revoke all on function public.admin_review_account_verification(uuid,text,text,timestamptz) from public,anon;
grant execute on function public.admin_review_account_verification(uuid,text,text,timestamptz) to authenticated;

create or replace function public.admin_grant_live_pro_membership(
  p_user_id uuid,p_tier_key text,p_days integer default 365,p_application_id uuid default null
) returns uuid language plpgsql security definer set search_path = '' set row_security = off
as $$
declare v_id uuid; v_old uuid;
begin
  perform public.require_tikora_admin();
  if p_user_id is null or p_days is null or p_days not between 1 and 3660 or not exists(select 1 from public.profiles where id=p_user_id) then raise exception 'Invalid account or membership duration'; end if;
  if not exists(select 1 from public.live_pro_tiers where tier_key=p_tier_key and active) then raise exception 'Unknown or inactive LIVE PRO tier'; end if;
  if p_application_id is not null and not exists(select 1 from public.live_pro_applications where id=p_application_id and user_id=p_user_id and status in ('pending','needs_information')) then raise exception 'Application does not belong to this user or is not reviewable'; end if;
  select id into v_old from public.live_pro_memberships where user_id=p_user_id and status='active' for update;
  if v_old is not null then update public.live_pro_memberships set status='cancelled',updated_at=now() where id=v_old; end if;
  insert into public.live_pro_memberships(user_id,tier_key,application_id,starts_at,ends_at,granted_by)
  values(p_user_id,p_tier_key,p_application_id,now(),now()+make_interval(days=>p_days),auth.uid()) returning id into v_id;
  if p_application_id is not null then update public.live_pro_applications set status='approved',reviewed_at=now(),updated_at=now() where id=p_application_id; end if;
  insert into public.live_pro_membership_events(membership_id,user_id,actor_user_id,event_type,details)
  values(v_id,p_user_id,auth.uid(),'approved',jsonb_build_object('tier',p_tier_key,'days',p_days,'application_id',p_application_id));
  insert into public.tikora_admin_audit_log(actor_user_id,action,target_user_id,details)
  values(auth.uid(),'live_pro_membership_granted',p_user_id,jsonb_build_object('membership_id',v_id,'tier',p_tier_key,'days',p_days));
  return v_id;
end $$;
revoke all on function public.admin_grant_live_pro_membership(uuid,text,integer,uuid) from public,anon;
grant execute on function public.admin_grant_live_pro_membership(uuid,text,integer,uuid) to authenticated;

create or replace function public.admin_set_live_pro_membership_status(p_membership_id uuid,p_status text,p_reason text default '')
returns boolean language plpgsql security definer set search_path = '' set row_security = off
as $$
declare v_m public.live_pro_memberships%rowtype;
begin
  perform public.require_tikora_admin();
  if p_status not in ('suspended','active','cancelled','expired') or char_length(coalesce(p_reason,''))>2000 then raise exception 'Invalid membership status'; end if;
  select * into v_m from public.live_pro_memberships where id=p_membership_id for update;
  if not found then raise exception 'Membership not found'; end if;
  if p_status='active' and v_m.ends_at is not null and v_m.ends_at<=now() then raise exception 'Expired membership must be renewed, not reinstated'; end if;
  update public.live_pro_memberships set status=p_status,updated_at=now() where id=p_membership_id;
  insert into public.live_pro_membership_events(membership_id,user_id,actor_user_id,event_type,details)
  values(v_m.id,v_m.user_id,auth.uid(),case p_status when 'suspended' then 'suspended' when 'active' then 'reinstated' when 'expired' then 'expired' else 'cancelled' end,jsonb_build_object('reason',p_reason));
  insert into public.tikora_admin_audit_log(actor_user_id,action,target_user_id,details)
  values(auth.uid(),'live_pro_membership_'||p_status,v_m.user_id,jsonb_build_object('membership_id',v_m.id,'reason',p_reason));
  return true;
end $$;
revoke all on function public.admin_set_live_pro_membership_status(uuid,text,text) from public,anon;
grant execute on function public.admin_set_live_pro_membership_status(uuid,text,text) to authenticated;

create or replace function public.admin_review_live_pro_appeal(p_appeal_id uuid,p_decision text,p_reviewer_note text default '')
returns boolean language plpgsql security definer set search_path = '' set row_security = off
as $$
declare v_a public.live_pro_appeals%rowtype;
begin
  perform public.require_tikora_admin();
  if p_decision not in ('accepted','denied') or char_length(coalesce(p_reviewer_note,''))>2000 then raise exception 'Invalid appeal decision'; end if;
  select * into v_a from public.live_pro_appeals where id=p_appeal_id for update;
  if not found or v_a.status<>'pending' then raise exception 'Appeal is not pending'; end if;
  update public.live_pro_appeals set status=p_decision,reviewer_note=trim(coalesce(p_reviewer_note,'')),reviewed_at=now() where id=p_appeal_id;
  if p_decision='accepted' then
    update public.live_pro_memberships set status='active',updated_at=now() where id=v_a.membership_id and status='suspended' and (ends_at is null or ends_at>now());
  end if;
  insert into public.live_pro_membership_events(membership_id,user_id,actor_user_id,event_type,details)
  values(v_a.membership_id,v_a.user_id,auth.uid(),case p_decision when 'accepted' then 'appeal_accepted' else 'appeal_denied' end,jsonb_build_object('appeal_id',p_appeal_id,'note',p_reviewer_note));
  insert into public.tikora_admin_audit_log(actor_user_id,action,target_user_id,details)
  values(auth.uid(),'live_pro_appeal_'||p_decision,v_a.user_id,jsonb_build_object('appeal_id',p_appeal_id,'note',p_reviewer_note));
  return true;
end $$;
revoke all on function public.admin_review_live_pro_appeal(uuid,text,text) from public,anon;
grant execute on function public.admin_review_live_pro_appeal(uuid,text,text) to authenticated;

-- Entitlements are derived only from active, unexpired membership rows.
create or replace function public.get_my_live_pro_entitlements()
returns jsonb language sql stable security definer set search_path = '' set row_security = off
as $$
  select coalesce(t.entitlements,'{}'::jsonb) || jsonb_build_object('tier',t.tier_key,'membership_id',m.id,'ends_at',m.ends_at)
  from public.live_pro_memberships m join public.live_pro_tiers t on t.tier_key=m.tier_key and t.active
  where m.user_id=(select auth.uid()) and m.status='active' and (m.ends_at is null or m.ends_at>now())
  order by m.created_at desc limit 1
$$;
revoke all on function public.get_my_live_pro_entitlements() from public,anon;
grant execute on function public.get_my_live_pro_entitlements() to authenticated;

create or replace function public.admin_list_phase8_applications()
returns jsonb language plpgsql stable security definer set search_path = '' set row_security = off
as $$
begin
  perform public.require_tikora_admin();
  return jsonb_build_object(
    'verification',coalesce((select jsonb_agg(to_jsonb(a) order by a.submitted_at desc) from public.account_verification_applications a where a.status in ('pending','needs_information')),'[]'::jsonb),
    'live_pro',coalesce((select jsonb_agg(to_jsonb(a) order by a.submitted_at desc) from public.live_pro_applications a where a.status in ('pending','needs_information')),'[]'::jsonb),
    'verification_appeals',coalesce((select jsonb_agg(to_jsonb(a) order by a.created_at desc) from public.account_verification_appeals a where a.status='pending'),'[]'::jsonb),
    'live_pro_appeals',coalesce((select jsonb_agg(to_jsonb(a) order by a.created_at desc) from public.live_pro_appeals a where a.status='pending'),'[]'::jsonb)
  );
end $$;
revoke all on function public.admin_list_phase8_applications() from public,anon;
grant execute on function public.admin_list_phase8_applications() to authenticated;

commit;


-- Complete review, appeal, revocation and owner-status contracts.
begin;

create or replace function public.admin_review_live_pro_application(
  p_application_id uuid,p_status text,p_reviewer_note text default '',p_membership_days integer default 365
) returns boolean language plpgsql security definer set search_path = '' set row_security = off
as $$
declare v_app public.live_pro_applications%rowtype;
begin
  perform public.require_tikora_admin();
  if p_status not in ('needs_information','approved','rejected') or char_length(coalesce(p_reviewer_note,''))>2000 then raise exception 'Invalid LIVE PRO review decision'; end if;
  select * into v_app from public.live_pro_applications where id=p_application_id for update;
  if not found or v_app.status not in ('pending','needs_information') then raise exception 'Application is not reviewable'; end if;
  if p_status='approved' then
    perform public.admin_grant_live_pro_membership(v_app.user_id,v_app.requested_tier,p_membership_days,v_app.id);
  else
    update public.live_pro_applications set status=p_status,reviewer_note=trim(coalesce(p_reviewer_note,'')),reviewed_at=now(),updated_at=now() where id=p_application_id;
    insert into public.tikora_admin_audit_log(actor_user_id,action,target_user_id,details)
    values(auth.uid(),'live_pro_application_'||p_status,v_app.user_id,jsonb_build_object('application_id',p_application_id,'note',p_reviewer_note));
  end if;
  return true;
end $$;
revoke all on function public.admin_review_live_pro_application(uuid,text,text,integer) from public,anon;
grant execute on function public.admin_review_live_pro_application(uuid,text,text,integer) to authenticated;

create or replace function public.admin_review_account_verification_appeal(
  p_appeal_id uuid,p_decision text,p_reviewer_note text default ''
) returns boolean language plpgsql security definer set search_path = '' set row_security = off
as $$
declare v_a public.account_verification_appeals%rowtype; v_app public.account_verification_applications%rowtype;
begin
  perform public.require_tikora_admin();
  if p_decision not in ('accepted','denied') or char_length(coalesce(p_reviewer_note,''))>2000 then raise exception 'Invalid appeal decision'; end if;
  select * into v_a from public.account_verification_appeals where id=p_appeal_id for update;
  if not found or v_a.status<>'pending' then raise exception 'Appeal is not pending'; end if;
  select * into v_app from public.account_verification_applications where id=v_a.application_id for update;
  update public.account_verification_appeals set status=p_decision,reviewer_note=trim(coalesce(p_reviewer_note,'')),reviewed_at=now() where id=p_appeal_id;
  if p_decision='accepted' then
    update public.account_verification_applications set status='approved',reviewed_at=now(),reviewer_note=trim(coalesce(p_reviewer_note,'')),updated_at=now() where id=v_app.id;
    insert into public.account_verification_badges(user_id,category,application_id,expires_at,public_label)
    values(v_app.user_id,v_app.category,v_app.id,v_app.expires_at,coalesce(v_app.public_name,''))
    on conflict(user_id,category) do update set application_id=excluded.application_id,verified_at=now(),expires_at=excluded.expires_at,public_label=excluded.public_label;
  end if;
  insert into public.tikora_admin_audit_log(actor_user_id,action,target_user_id,details)
  values(auth.uid(),'account_verification_appeal_'||p_decision,v_a.user_id,jsonb_build_object('appeal_id',p_appeal_id,'note',p_reviewer_note));
  return true;
end $$;
revoke all on function public.admin_review_account_verification_appeal(uuid,text,text) from public,anon;
grant execute on function public.admin_review_account_verification_appeal(uuid,text,text) to authenticated;

create or replace function public.admin_revoke_account_verification(p_user_id uuid,p_category text,p_reason text default '')
returns boolean language plpgsql security definer set search_path = '' set row_security = off
as $$
declare v_app_id uuid;
begin
  perform public.require_tikora_admin();
  if p_category not in ('identity','creator','celebrity','business','brand','organisation') or char_length(coalesce(p_reason,''))>2000 then raise exception 'Invalid verification revocation'; end if;
  delete from public.account_verification_badges where user_id=p_user_id and category=p_category;
  update public.account_verification_applications set status='revoked',reviewer_note=trim(coalesce(p_reason,'')),reviewed_at=now(),updated_at=now()
    where user_id=p_user_id and category=p_category and status='approved';
  select id into v_app_id from public.account_verification_applications
    where user_id=p_user_id and category=p_category order by reviewed_at desc nulls last limit 1;
  insert into public.tikora_admin_audit_log(actor_user_id,action,target_user_id,details)
  values(auth.uid(),'account_verification_revoked',p_user_id,jsonb_build_object('category',p_category,'reason',p_reason,'application_id',v_app_id));
  return true;
end $$;
revoke all on function public.admin_revoke_account_verification(uuid,text,text) from public,anon;
grant execute on function public.admin_revoke_account_verification(uuid,text,text) to authenticated;

create or replace function public.get_my_phase8_status()
returns jsonb language plpgsql stable security definer set search_path = '' set row_security = off
as $$
declare v_user uuid:=auth.uid();
begin
  if v_user is null then raise exception 'Authentication required'; end if;
  return jsonb_build_object(
    'verification_applications',coalesce((select jsonb_agg(jsonb_build_object('id',a.id,'category',a.category,'status',a.status,'reviewer_note',a.reviewer_note,'submitted_at',a.submitted_at,'reviewed_at',a.reviewed_at) order by a.submitted_at desc) from public.account_verification_applications a where a.user_id=v_user),'[]'::jsonb),
    'verification_badges',coalesce((select jsonb_agg(jsonb_build_object('category',b.category,'verified_at',b.verified_at,'expires_at',b.expires_at,'public_label',b.public_label)) from public.account_verification_badges b where b.user_id=v_user and (b.expires_at is null or b.expires_at>now())),'[]'::jsonb),
    'live_pro_applications',coalesce((select jsonb_agg(jsonb_build_object('id',a.id,'requested_tier',a.requested_tier,'status',a.status,'reviewer_note',a.reviewer_note,'submitted_at',a.submitted_at,'reviewed_at',a.reviewed_at) order by a.submitted_at desc) from public.live_pro_applications a where a.user_id=v_user),'[]'::jsonb),
    'live_pro_membership',(select jsonb_build_object('id',m.id,'tier',m.tier_key,'status',case when m.ends_at is not null and m.ends_at<=now() then 'expired' else m.status end,'starts_at',m.starts_at,'ends_at',m.ends_at,'entitlements',t.entitlements) from public.live_pro_memberships m join public.live_pro_tiers t on t.tier_key=m.tier_key where m.user_id=v_user order by m.created_at desc limit 1)
  );
end $$;
revoke all on function public.get_my_phase8_status() from public,anon;
grant execute on function public.get_my_phase8_status() to authenticated;

commit;

-- Private evidence storage for verification applications.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('tikora-verification-evidence','tikora-verification-evidence',false,10485760,array['application/pdf','image/jpeg','image/png','image/webp'])
on conflict (id) do update set public=false,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;

drop policy if exists "verification evidence owner upload" on storage.objects;
create policy "verification evidence owner upload" on storage.objects for insert to authenticated
with check (bucket_id='tikora-verification-evidence' and (storage.foldername(name))[1]=(select auth.uid())::text);

drop policy if exists "verification evidence owner read" on storage.objects;
create policy "verification evidence owner read" on storage.objects for select to authenticated
using (bucket_id='tikora-verification-evidence' and ((storage.foldername(name))[1]=(select auth.uid())::text or public.require_tikora_admin()));

drop policy if exists "verification evidence owner delete" on storage.objects;
create policy "verification evidence owner delete" on storage.objects for delete to authenticated
using (bucket_id='tikora-verification-evidence' and (storage.foldername(name))[1]=(select auth.uid())::text);
