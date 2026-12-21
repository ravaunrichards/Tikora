begin;

create table if not exists public.company_departments (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text not null default '',
  parent_department_id uuid references public.company_departments(id) on delete set null,
  active boolean not null default true,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint company_departments_name_length check (char_length(trim(name)) between 2 and 100),
  constraint company_departments_not_self_parent check (parent_department_id is null or parent_department_id <> id)
);
create unique index if not exists company_departments_name_unique on public.company_departments (lower(name));

create table if not exists public.company_job_titles (
  id uuid primary key default gen_random_uuid(),
  department_id uuid references public.company_departments(id) on delete set null,
  title text not null,
  level text not null default 'professional'
    check (level in ('executive','director','manager','supervisor','team_lead','professional','associate','intern')),
  description text not null default '',
  permissions text[] not null default '{}',
  active boolean not null default true,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint company_job_titles_title_length check (char_length(trim(title)) between 2 and 100)
);
create unique index if not exists company_job_titles_department_title_unique
  on public.company_job_titles (coalesce(department_id, '00000000-0000-0000-0000-000000000000'::uuid), lower(title));

create table if not exists public.company_employee_assignments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles(id) on delete cascade,
  department_id uuid not null references public.company_departments(id),
  job_title_id uuid not null references public.company_job_titles(id),
  manager_user_id uuid references public.profiles(id) on delete set null,
  employment_status text not null default 'active'
    check (employment_status in ('active','on_leave','suspended','terminated')),
  started_on date not null default current_date,
  notes text not null default '',
  assigned_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint company_employee_not_own_manager check (manager_user_id is null or manager_user_id <> user_id)
);
create index if not exists company_employee_department_idx on public.company_employee_assignments(department_id, employment_status);
create index if not exists company_employee_manager_idx on public.company_employee_assignments(manager_user_id);

alter table public.company_departments enable row level security;
alter table public.company_job_titles enable row level security;
alter table public.company_employee_assignments enable row level security;
revoke all on public.company_departments, public.company_job_titles, public.company_employee_assignments from anon, authenticated;

create or replace function public.company_list_departments()
returns table(id uuid, name text, description text, parent_department_id uuid, active boolean, employee_count bigint)
language plpgsql stable security definer set search_path = '' set row_security = off
as $$
begin
  perform public.require_tikora_admin();
  return query
  select d.id,d.name,d.description,d.parent_department_id,d.active,
    (select count(*) from public.company_employee_assignments e where e.department_id=d.id and e.employment_status <> 'terminated')
  from public.company_departments d order by d.name;
end;
$$;

create or replace function public.company_list_job_titles()
returns table(id uuid, department_id uuid, department_name text, title text, level text, description text, permissions text[], active boolean)
language plpgsql stable security definer set search_path = '' set row_security = off
as $$
begin
  perform public.require_tikora_admin();
  return query
  select j.id,j.department_id,d.name,j.title,j.level,j.description,j.permissions,j.active
  from public.company_job_titles j left join public.company_departments d on d.id=j.department_id
  order by d.name nulls first,j.title;
end;
$$;

create or replace function public.company_list_employees()
returns table(
  assignment_id uuid, user_id uuid, email text, username text, display_name text, avatar_url text,
  department_id uuid, department_name text, job_title_id uuid, job_title text, job_level text,
  manager_user_id uuid, manager_name text, employment_status text, started_on date, notes text, updated_at timestamptz
)
language plpgsql stable security definer set search_path = '' set row_security = off
as $$
begin
  perform public.require_tikora_admin();
  return query
  select e.id,e.user_id,u.email::text,p.username,p.display_name,p.avatar_url,
    e.department_id,d.name,e.job_title_id,j.title,j.level,e.manager_user_id,
    coalesce(mp.display_name,mp.username),e.employment_status,e.started_on,e.notes,e.updated_at
  from public.company_employee_assignments e
  join public.profiles p on p.id=e.user_id
  join auth.users u on u.id=e.user_id
  join public.company_departments d on d.id=e.department_id
  join public.company_job_titles j on j.id=e.job_title_id
  left join public.profiles mp on mp.id=e.manager_user_id
  order by case e.employment_status when 'active' then 0 when 'on_leave' then 1 when 'suspended' then 2 else 3 end,
    d.name,coalesce(p.display_name,p.username);
end;
$$;

create or replace function public.company_search_users(p_search text)
returns table(user_id uuid,email text,username text,display_name text,avatar_url text)
language plpgsql stable security definer set search_path = '' set row_security = off
as $$
begin
  perform public.require_tikora_admin();
  if char_length(trim(coalesce(p_search,''))) < 2 then
    raise exception 'Enter at least two characters to search Tikora accounts';
  end if;
  return query
  select u.id,u.email::text,p.username,p.display_name,p.avatar_url
  from auth.users u join public.profiles p on p.id=u.id
  where coalesce(u.email,'') ilike '%'||trim(p_search)||'%'
     or coalesce(p.username,'') ilike '%'||trim(p_search)||'%'
     or coalesce(p.display_name,'') ilike '%'||trim(p_search)||'%'
  order by p.display_name nulls last,p.username limit 20;
end;
$$;

create or replace function public.company_save_department(
  p_id uuid default null,p_name text default null,p_description text default '',p_parent_department_id uuid default null
) returns uuid
language plpgsql security definer set search_path = '' set row_security = off
as $$
declare v_id uuid;
begin
  perform public.require_tikora_admin();
  if nullif(trim(coalesce(p_name,'')),'') is null or char_length(trim(p_name)) > 100 then raise exception 'Enter a department name between 2 and 100 characters'; end if;
  if p_parent_department_id=p_id and p_id is not null then raise exception 'A department cannot be its own parent'; end if;
  if p_id is null then
    insert into public.company_departments(name,description,parent_department_id,created_by)
    values(trim(p_name),left(coalesce(p_description,''),1000),p_parent_department_id,auth.uid()) returning id into v_id;
  else
    update public.company_departments set name=trim(p_name),description=left(coalesce(p_description,''),1000),
      parent_department_id=p_parent_department_id,updated_at=now() where id=p_id returning id into v_id;
    if v_id is null then raise exception 'Department not found'; end if;
  end if;
  insert into public.tikora_admin_audit_log(actor_user_id,action,target_record_id,details)
  values(auth.uid(),case when p_id is null then 'company_department_created' else 'company_department_updated' end,v_id,
    jsonb_build_object('name',trim(p_name),'parent_department_id',p_parent_department_id));
  return v_id;
end;
$$;

create or replace function public.company_set_department_active(p_id uuid,p_active boolean)
returns boolean language plpgsql security definer set search_path = '' set row_security = off
as $$
begin
  perform public.require_tikora_admin();
  update public.company_departments set active=p_active,updated_at=now() where id=p_id;
  if not found then raise exception 'Department not found'; end if;
  insert into public.tikora_admin_audit_log(actor_user_id,action,target_record_id,details)
  values(auth.uid(),'company_department_status_changed',p_id,jsonb_build_object('active',p_active));
  return true;
end;
$$;

create or replace function public.company_save_job_title(
  p_id uuid default null,p_department_id uuid default null,p_title text default null,p_level text default 'professional',
  p_description text default '',p_permissions text[] default '{}'
) returns uuid
language plpgsql security definer set search_path = '' set row_security = off
as $$
declare v_id uuid; v_allowed text[] := array[
  'company.view','company.manage_employees','company.manage_departments','company.manage_job_titles',
  'company.view_audit','projects.manage','support.manage','finance.view','marketing.manage','analytics.view'
];
begin
  perform public.require_tikora_admin();
  if nullif(trim(coalesce(p_title,'')),'') is null or char_length(trim(p_title)) > 100 then raise exception 'Enter a job title between 2 and 100 characters'; end if;
  if p_level not in ('executive','director','manager','supervisor','team_lead','professional','associate','intern') then raise exception 'Invalid job level'; end if;
  if p_department_id is not null and not exists(select 1 from public.company_departments where id=p_department_id and active) then raise exception 'Select an active department'; end if;
  if exists(select 1 from unnest(coalesce(p_permissions,'{}')) perm where not (perm=any(v_allowed))) then raise exception 'One or more permissions are not supported'; end if;
  if p_id is null then
    insert into public.company_job_titles(department_id,title,level,description,permissions,created_by)
    values(p_department_id,trim(p_title),p_level,left(coalesce(p_description,''),1000),coalesce(p_permissions,'{}'),auth.uid()) returning id into v_id;
  else
    update public.company_job_titles set department_id=p_department_id,title=trim(p_title),level=p_level,
      description=left(coalesce(p_description,''),1000),permissions=coalesce(p_permissions,'{}'),updated_at=now()
      where id=p_id returning id into v_id;
    if v_id is null then raise exception 'Job title not found'; end if;
  end if;
  insert into public.tikora_admin_audit_log(actor_user_id,action,target_record_id,details)
  values(auth.uid(),case when p_id is null then 'company_job_title_created' else 'company_job_title_updated' end,v_id,
    jsonb_build_object('title',trim(p_title),'level',p_level,'permissions',coalesce(p_permissions,'{}')));
  return v_id;
end;
$$;

create or replace function public.company_assign_employee(
  p_user_id uuid,p_department_id uuid,p_job_title_id uuid,p_manager_user_id uuid default null,
  p_employment_status text default 'active',p_started_on date default current_date,p_notes text default ''
) returns uuid
language plpgsql security definer set search_path = '' set row_security = off
as $$
declare v_id uuid;
begin
  perform public.require_tikora_admin();
  if p_user_id is null or not exists(select 1 from public.profiles where id=p_user_id) then raise exception 'Select an existing Tikora account'; end if;
  if p_employment_status not in ('active','on_leave','suspended','terminated') then raise exception 'Invalid employment status'; end if;
  if p_manager_user_id=p_user_id then raise exception 'An employee cannot report to themselves'; end if;
  if not exists(select 1 from public.company_departments where id=p_department_id and active) then raise exception 'Select an active department'; end if;
  if not exists(select 1 from public.company_job_titles where id=p_job_title_id and active and (department_id is null or department_id=p_department_id)) then
    raise exception 'Select an active job title for this department';
  end if;
  if p_manager_user_id is not null and not exists(
    select 1 from public.company_employee_assignments where user_id=p_manager_user_id and employment_status='active'
  ) then raise exception 'The selected manager must be an active company employee'; end if;
  insert into public.company_employee_assignments(user_id,department_id,job_title_id,manager_user_id,employment_status,started_on,notes,assigned_by)
  values(p_user_id,p_department_id,p_job_title_id,p_manager_user_id,coalesce(p_employment_status,'active'),coalesce(p_started_on,current_date),left(coalesce(p_notes,''),2000),auth.uid())
  on conflict(user_id) do update set department_id=excluded.department_id,job_title_id=excluded.job_title_id,
    manager_user_id=excluded.manager_user_id,employment_status=excluded.employment_status,started_on=excluded.started_on,
    notes=excluded.notes,assigned_by=auth.uid(),updated_at=now()
  returning id into v_id;
  insert into public.tikora_admin_audit_log(actor_user_id,action,target_user_id,target_record_id,details)
  values(auth.uid(),'company_employee_assignment_saved',p_user_id,v_id,
    jsonb_build_object('department_id',p_department_id,'job_title_id',p_job_title_id,'manager_user_id',p_manager_user_id,'employment_status',p_employment_status));
  return v_id;
end;
$$;

create or replace function public.company_remove_employee(p_assignment_id uuid)
returns boolean language plpgsql security definer set search_path = '' set row_security = off
as $$
declare v_user_id uuid;
begin
  perform public.require_tikora_admin();
  update public.company_employee_assignments set employment_status='terminated',manager_user_id=null,updated_at=now()
  where id=p_assignment_id returning user_id into v_user_id;
  if v_user_id is null then raise exception 'Employee assignment not found'; end if;
  update public.company_employee_assignments set manager_user_id=null,updated_at=now() where manager_user_id=v_user_id;
  insert into public.tikora_admin_audit_log(actor_user_id,action,target_user_id,target_record_id,details)
  values(auth.uid(),'company_employee_terminated',v_user_id,p_assignment_id,'{}'::jsonb);
  return true;
end;
$$;

do $$
declare fn text;
begin
  foreach fn in array array[
    'company_list_departments()','company_list_job_titles()','company_list_employees()','company_search_users(text)',
    'company_save_department(uuid,text,text,uuid)','company_set_department_active(uuid,boolean)',
    'company_save_job_title(uuid,uuid,text,text,text,text[])','company_assign_employee(uuid,uuid,uuid,uuid,text,date,text)',
    'company_remove_employee(uuid)'
  ] loop
    execute format('revoke all on function public.%s from public, anon',fn);
    execute format('grant execute on function public.%s to authenticated',fn);
  end loop;
end;
$$;

commit;
