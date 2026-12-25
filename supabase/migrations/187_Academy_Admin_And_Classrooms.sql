-- Tikora Academy administration, learner privacy and live-class foundation.
-- Additive migration: no existing platform tables or provider credentials are modified.
begin;

create table if not exists public.academy_platform_settings (
  singleton boolean primary key default true check (singleton),
  academy_enabled boolean not null default true,
  maintenance_mode boolean not null default false,
  enrollment_open boolean not null default true,
  live_classes_enabled boolean not null default true,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null
);
insert into public.academy_platform_settings(singleton)
values (true) on conflict (singleton) do nothing;

create table if not exists public.academy_course_controls (
  course_id text primary key check (course_id ~ '^[a-z0-9][a-z0-9_-]{1,100}$'),
  title text not null,
  is_published boolean not null default true,
  enrollment_open boolean not null default true,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null
);
insert into public.academy_course_controls(course_id,title)
values
  ('nc-tractor-operation-and-maintenance-level-2', 'Tractor Operation and Maintenance — Level 2'),
  ('nc-allied-health-health-care-assistance-patient-care-level-2', 'Allied Health — Health Care Assistance (Patient Care) — Level 2'),
  ('nc-allied-health-health-care-assistance-patient-care-level-3', 'Allied Health — Health Care Assistance (Patient Care) — Level 3'),
  ('nc-electric-hybrid-vehicle-hazard-management-level-1', 'Electric / Hybrid Vehicle Hazard Management — Level 1'),
  ('nc-motor-vehicle-repairs-level-2', 'Motor Vehicle Repairs — Level 2'),
  ('nc-cosmetology-level-2', 'Cosmetology — Level 2'),
  ('nc-general-beauty-therapy-level-3', 'General Beauty Therapy — Level 3'),
  ('nc-hair-styling-level-2', 'Hair Styling — Level 2'),
  ('nc-massage-therapy-level-4', 'Massage Therapy — Level 4'),
  ('nc-business-management-supervision-level-3', 'Business Management — (Supervision) — Level 3'),
  ('nc-human-resource-management-level-4', 'Human Resource Management — Level 4'),
  ('nc-supervisory-management-level-3', 'Supervisory Management — Level 3'),
  ('nc-customer-service-level-2', 'Customer Service — Level 2'),
  ('nc-early-childhood-special-needs-level-3', 'Early Childhood Special Needs — Level 3'),
  ('nc-electrical-installation-level-3', 'Electrical Installation — Level 3'),
  ('nc-electrical-installation-level-4', 'Electrical Installation — Level 4'),
  ('nc-mechatronics-level-3', 'Mechatronics — Level 3'),
  ('nc-carpentry-level-3', 'Carpentry — Level 3'),
  ('nc-greenhouse-technology-level-2', 'Greenhouse Technology — Level 2'),
  ('nc-housekeeping-operations-level-2', 'Housekeeping Operations — Level 2'),
  ('nc-housekeeping-supervison-level-3', 'Housekeeping Supervision — Level 3'),
  ('nc-commercial-food-preparation-level-2', 'Commercial Food Preparation — Level 2'),
  ('nc-hospitality-villa-properties-services-level-2', 'Hospitality Villa / Properties Services — Level 2'),
  ('nc-housekeeping-linen-room-attendant-level-2', 'Housekeeping (Linen Room Attendant) — Level 2'),
  ('nc-industrial-security-operations-level-3', 'Industrial Security Operations — Level 3'),
  ('nc-computer-service-and-support-level-2', 'Computer Service and Support — Level 2'),
  ('nc-data-operations-level-2', 'Data Operations — Level 2'),
  ('nc-network-engineering-level-4', 'Network Engineering — Level 4'),
  ('nc-air-conditioning-refrigeration-level-2', 'Air Conditioning & Refrigeration (Commercial/Industrial) — Level 2'),
  ('nc-air-conditioning-and-refrigeration-level-2', 'Air Conditioning & Refrigeration (Domestic/Light-Commercial) — Level 2'),
  ('nc-electrical-electronic-maintenance-level-2', 'Electrical / Electronic Maintenance — Level 2'),
  ('nc-industrial-electrical-maintenance-level-3', 'Industrial Electrical Maintenance — Level 3'),
  ('nc-plumbing-level-2', 'Plumbing — Level 2'),
  ('nc-welding-level-2', 'Welding — Level 2'),
  ('nc-forklifting-operations-level-2', 'Forklifting Operations — Level 2')
on conflict (course_id) do update set title = excluded.title;

create table if not exists public.academy_course_staff (
  course_id text not null references public.academy_course_controls(course_id) on update cascade on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'instructor' check (role in ('instructor')),
  assigned_by uuid references auth.users(id) on delete set null,
  assigned_at timestamptz not null default now(),
  primary key(course_id,user_id)
);
create index if not exists academy_course_staff_user_idx on public.academy_course_staff(user_id,course_id);

create table if not exists public.academy_class_sessions (
  id uuid primary key default gen_random_uuid(),
  course_id text not null references public.academy_course_controls(course_id) on update cascade,
  title text not null check (length(btrim(title)) between 3 and 180),
  description text not null default '',
  instructor_id uuid not null references auth.users(id) on delete restrict,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  room_name text not null unique,
  status text not null default 'scheduled' check (status in ('scheduled','live','ended','cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at > starts_at)
);
create index if not exists academy_class_sessions_schedule_idx
  on public.academy_class_sessions(status, starts_at);

create table if not exists public.academy_course_enrollments (
  course_id text not null references public.academy_course_controls(course_id) on update cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  enrolled_at timestamptz not null default now(),
  status text not null default 'active' check (status in ('active','completed','withdrawn')),
  primary key(course_id,user_id)
);
create index if not exists academy_course_enrollments_user_idx
  on public.academy_course_enrollments(user_id, status);

create table if not exists public.academy_class_enrollments (
  session_id uuid not null references public.academy_class_sessions(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'learner' check (role in ('instructor','learner')),
  joined_at timestamptz,
  left_at timestamptz,
  attendance_seconds integer not null default 0 check (attendance_seconds >= 0),
  updated_at timestamptz not null default now(),
  primary key(session_id,user_id)
);
create index if not exists academy_class_enrollments_user_idx
  on public.academy_class_enrollments(user_id, session_id);

create table if not exists public.academy_user_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  profile_public boolean not null default true,
  show_progress boolean not null default false,
  allow_messages boolean not null default true,
  share_progress_to_tikora boolean not null default false,
  show_name_in_class boolean not null default true,
  updated_at timestamptz not null default now()
);

alter table public.academy_platform_settings enable row level security;
alter table public.academy_course_controls enable row level security;
alter table public.academy_class_sessions enable row level security;
alter table public.academy_course_staff enable row level security;
alter table public.academy_course_enrollments enable row level security;
alter table public.academy_class_enrollments enable row level security;
alter table public.academy_user_preferences enable row level security;
revoke all on public.academy_platform_settings, public.academy_course_controls,
  public.academy_class_sessions, public.academy_course_staff, public.academy_course_enrollments,
  public.academy_class_enrollments, public.academy_user_preferences from anon, authenticated;

create or replace function public.admin_get_academy_control_state()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
set row_security = off
as $$
begin
  perform public.require_tikora_admin();
  return jsonb_build_object(
    'settings', (select to_jsonb(s) - 'singleton' from public.academy_platform_settings s where s.singleton = true),
    'courses', coalesce((select jsonb_agg(to_jsonb(c) order by c.title) from public.academy_course_controls c), '[]'::jsonb),
    'instructors', coalesce((select jsonb_agg(jsonb_build_object('course_id',st.course_id,'course_title',c.title,'user_id',st.user_id,'email',u.email,'username',p.username,'display_name',p.display_name) order by c.title,coalesce(p.display_name,p.username,u.email)) from public.academy_course_staff st join public.academy_course_controls c on c.course_id=st.course_id join auth.users u on u.id=st.user_id left join public.profiles p on p.id=st.user_id), '[]'::jsonb),
    'sessions', coalesce((select jsonb_agg(to_jsonb(v) order by v.starts_at desc) from (
      select s.id,s.course_id,c.title as course_title,s.title,s.description,s.instructor_id,
             s.starts_at,s.ends_at,s.room_name,s.status,s.created_at,
             (select count(*) from public.academy_class_enrollments e where e.session_id=s.id and e.joined_at is not null) as attended_participants,
             (select coalesce(sum(e.attendance_seconds),0) from public.academy_class_enrollments e where e.session_id=s.id) as attendance_seconds
      from public.academy_class_sessions s
      join public.academy_course_controls c on c.course_id=s.course_id
      order by s.starts_at desc limit 100
    ) v), '[]'::jsonb)
  );
end;
$$;

create or replace function public.admin_update_academy_controls(
  p_academy_enabled boolean,
  p_maintenance_mode boolean,
  p_enrollment_open boolean,
  p_live_classes_enabled boolean
)
returns jsonb
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare result jsonb;
begin
  perform public.require_tikora_admin();
  update public.academy_platform_settings
  set academy_enabled=p_academy_enabled,
      maintenance_mode=p_maintenance_mode,
      enrollment_open=p_enrollment_open,
      live_classes_enabled=p_live_classes_enabled,
      updated_at=now(), updated_by=auth.uid()
  where singleton=true
  returning to_jsonb(academy_platform_settings) - 'singleton' into result;
  insert into public.tikora_admin_audit_log(actor_user_id, action, details)
  values(auth.uid(),'academy.settings.updated',result);
  return result;
end;
$$;

create or replace function public.admin_upsert_academy_course_control(
  p_course_id text,
  p_title text,
  p_is_published boolean,
  p_enrollment_open boolean
)
returns jsonb
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare result jsonb;
begin
  perform public.require_tikora_admin();
  if p_course_id !~ '^[a-z0-9][a-z0-9_-]{1,100}$' or length(btrim(p_title)) not between 3 and 180 then
    raise exception 'Invalid Academy course control input' using errcode='22023';
  end if;
  insert into public.academy_course_controls(course_id,title,is_published,enrollment_open,updated_at,updated_by)
  values(p_course_id,btrim(p_title),p_is_published,p_enrollment_open,now(),auth.uid())
  on conflict(course_id) do update set title=excluded.title,is_published=excluded.is_published,
    enrollment_open=excluded.enrollment_open,updated_at=now(),updated_by=auth.uid()
  returning to_jsonb(academy_course_controls) into result;
  insert into public.tikora_admin_audit_log(actor_user_id, action, details)
  values(auth.uid(),'academy.course.control.updated',result);
  return result;
end;
$$;

create or replace function public.admin_assign_academy_instructor_by_email(
  p_course_id text,
  p_email text,
  p_active boolean default true
)
returns jsonb
language plpgsql
security definer
set search_path = ''
set row_security = off
as $academy$
declare target_id uuid; result jsonb;
begin
  perform public.require_tikora_admin();
  select id into target_id from auth.users where lower(email)=lower(btrim(p_email)) limit 1;
  if target_id is null then raise exception 'No TIKORA account matches that email address' using errcode='P0002'; end if;
  if not exists(select 1 from public.academy_course_controls where course_id=p_course_id and is_published=true) then
    raise exception 'Published Academy course not found' using errcode='22023';
  end if;
  if p_active then
    insert into public.academy_course_staff(course_id,user_id,role,assigned_by)
    values(p_course_id,target_id,'instructor',auth.uid())
    on conflict(course_id,user_id) do update set assigned_by=auth.uid(),assigned_at=now();
  else
    delete from public.academy_course_staff where course_id=p_course_id and user_id=target_id;
  end if;
  result := jsonb_build_object('course_id',p_course_id,'user_id',target_id,'active',p_active);
  insert into public.tikora_admin_audit_log(actor_user_id,action,target_user_id,details)
  values(auth.uid(),'academy.instructor.assignment.updated',target_id,result);
  return result;
end;
$academy$;

create or replace function public.admin_create_academy_class_session(
  p_course_id text,
  p_title text,
  p_description text,
  p_starts_at timestamptz,
  p_ends_at timestamptz,
  p_instructor_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare new_id uuid; result jsonb; chosen_instructor uuid;
begin
  perform public.require_tikora_admin();
  if p_starts_at <= now() - interval '5 minutes' or p_ends_at <= p_starts_at
     or p_ends_at - p_starts_at > interval '8 hours'
     or length(btrim(p_title)) not between 3 and 180 then
    raise exception 'Invalid class schedule or title' using errcode='22023';
  end if;
  if not exists(select 1 from public.academy_platform_settings where singleton=true and academy_enabled=true and maintenance_mode=false and live_classes_enabled=true) then
    raise exception 'Tikora Academy live classes are currently disabled' using errcode='55000';
  end if;
  if not exists(select 1 from public.academy_course_controls where course_id=p_course_id and is_published=true) then
    raise exception 'Course is not published or does not exist' using errcode='22023';
  end if;
  chosen_instructor := coalesce(p_instructor_id,auth.uid());
  if chosen_instructor <> auth.uid() and not exists(select 1 from public.academy_course_staff where course_id=p_course_id and user_id=chosen_instructor and role='instructor') then
    raise exception 'Selected instructor is not assigned to this course' using errcode='42501';
  end if;
  new_id := gen_random_uuid();
  insert into public.academy_class_sessions(id,course_id,title,description,instructor_id,starts_at,ends_at,room_name)
  values(new_id,p_course_id,btrim(p_title),coalesce(p_description,''),chosen_instructor,p_starts_at,p_ends_at,'academy-'||replace(new_id::text,'-',''));
  insert into public.academy_class_enrollments(session_id,user_id,role)
  values(new_id,chosen_instructor,'instructor');
  select to_jsonb(s) into result from public.academy_class_sessions s where s.id=new_id;
  insert into public.tikora_admin_audit_log(actor_user_id, action, target_record_id, details)
  values(auth.uid(),'academy.class.session.created',new_id,result);
  return result;
end;
$$;

create or replace function public.admin_cancel_academy_class_session(p_session_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
begin
  perform public.require_tikora_admin();
  update public.academy_class_sessions set status='cancelled',updated_at=now()
  where id=p_session_id and status in ('scheduled','live');
  if not found then return false; end if;
  insert into public.tikora_admin_audit_log(actor_user_id, action, target_record_id, details)
  values(auth.uid(),'academy.class.session.cancelled',p_session_id,jsonb_build_object('session_id',p_session_id));
  return true;
end;
$$;

revoke all on function public.admin_get_academy_control_state() from public,anon;
revoke all on function public.admin_update_academy_controls(boolean,boolean,boolean,boolean) from public,anon;
revoke all on function public.admin_upsert_academy_course_control(text,text,boolean,boolean) from public,anon;
revoke all on function public.admin_assign_academy_instructor_by_email(text,text,boolean) from public,anon;
revoke all on function public.admin_create_academy_class_session(text,text,text,timestamptz,timestamptz,uuid) from public,anon;
revoke all on function public.admin_cancel_academy_class_session(uuid) from public,anon;
grant execute on function public.admin_get_academy_control_state() to authenticated;
grant execute on function public.admin_update_academy_controls(boolean,boolean,boolean,boolean) to authenticated;
grant execute on function public.admin_upsert_academy_course_control(text,text,boolean,boolean) to authenticated;
grant execute on function public.admin_assign_academy_instructor_by_email(text,text,boolean) to authenticated;
grant execute on function public.admin_create_academy_class_session(text,text,text,timestamptz,timestamptz,uuid) to authenticated;
grant execute on function public.admin_cancel_academy_class_session(uuid) to authenticated;

comment on table public.academy_platform_settings is 'TIKORA Admin Centre controls for the independently deployed Tikora Academy feature.';
comment on table public.academy_class_sessions is 'Instructor-led Tikora Academy virtual classroom schedule; LiveKit rooms are isolated with the academy- prefix.';
comment on table public.academy_user_preferences is 'TIKORA-authenticated Academy learner privacy preferences.';

commit;
