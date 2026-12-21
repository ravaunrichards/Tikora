begin;

create table if not exists public.tikora_admin_department_access (
  user_id uuid not null references auth.users(id) on delete cascade,
  department text not null check (department in (
    'dashboard','users','creators_businesses','content_moderation','live_control',
    'battles','gifts_animation','financial','monetisation','verification',
    'live_pro','social','gifters','teams_rangers','rankings_recommendations',
    'reports_appeals','security_fraud','notifications','advertising_commerce',
    'platform_configuration','infrastructure','audit_reporting'
  )),
  department_role text not null check (department_role in (
    'administrator','moderator','finance_staff','verification_reviewer',
    'live_manager','support_personnel','analyst','operator'
  )),
  can_view boolean not null default true,
  can_manage boolean not null default false,
  granted_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, department),
  check (not can_manage or can_view)
);

alter table public.tikora_admin_department_access enable row level security;
revoke all on public.tikora_admin_department_access from public, anon, authenticated;

create index if not exists tikora_admin_department_access_department_idx
  on public.tikora_admin_department_access(department, user_id);

create or replace function public.admin_list_department_access()
returns table (
  user_id uuid,
  email text,
  department text,
  department_role text,
  can_view boolean,
  can_manage boolean,
  granted_by uuid,
  created_at timestamptz,
  updated_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
set row_security = off
as $$
begin
  if not exists (
    select 1 from public.tikora_admins
    where user_id = auth.uid() and role = 'super_admin'
  ) then
    raise exception 'Super Admin authorization required' using errcode = '42501';
  end if;
  return query
    select a.user_id, u.email::text, a.department, a.department_role,
           a.can_view, a.can_manage, a.granted_by, a.created_at, a.updated_at
    from public.tikora_admin_department_access a
    join auth.users u on u.id = a.user_id
    order by a.department, lower(u.email);
end;
$$;
revoke all on function public.admin_list_department_access() from public, anon;
grant execute on function public.admin_list_department_access() to authenticated;

create or replace function public.admin_set_department_access(
  p_email text,
  p_department text,
  p_department_role text,
  p_can_view boolean default true,
  p_can_manage boolean default false
)
returns boolean
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare
  target_id uuid;
begin
  if not exists (
    select 1 from public.tikora_admins
    where user_id = auth.uid() and role = 'super_admin'
  ) then
    raise exception 'Super Admin authorization required' using errcode = '42501';
  end if;
  if p_department not in (
    'dashboard','users','creators_businesses','content_moderation','live_control',
    'battles','gifts_animation','financial','monetisation','verification',
    'live_pro','social','gifters','teams_rangers','rankings_recommendations',
    'reports_appeals','security_fraud','notifications','advertising_commerce',
    'platform_configuration','infrastructure','audit_reporting'
  ) then
    raise exception 'Invalid administrative department';
  end if;
  if p_department_role = 'remove' then
    select id into target_id from auth.users
      where lower(email) = lower(trim(p_email)) and email_confirmed_at is not null;
    if target_id is null then raise exception 'No verified account found for that email'; end if;
    delete from public.tikora_admin_department_access
      where user_id = target_id and department = p_department;
    insert into public.tikora_admin_audit_log(actor_user_id, action, target_user_id, details)
      values(auth.uid(), 'department_access_revoked', target_id,
        jsonb_build_object('department', p_department));
    return true;
  end if;
  if p_department_role not in (
    'administrator','moderator','finance_staff','verification_reviewer',
    'live_manager','support_personnel','analyst','operator'
  ) then raise exception 'Invalid department role'; end if;
  if coalesce(p_can_manage, false) and not coalesce(p_can_view, false) then
    raise exception 'Manage permission requires view permission';
  end if;
  select id into target_id from auth.users
    where lower(email) = lower(trim(p_email)) and email_confirmed_at is not null;
  if target_id is null then raise exception 'No verified account found for that email'; end if;
  if target_id = auth.uid() then raise exception 'You cannot change your own department access'; end if;
  insert into public.tikora_admin_department_access(
    user_id, department, department_role, can_view, can_manage, granted_by
  ) values (
    target_id, p_department, p_department_role, coalesce(p_can_view,true),
    coalesce(p_can_manage,false), auth.uid()
  )
  on conflict(user_id, department) do update set
    department_role = excluded.department_role,
    can_view = excluded.can_view,
    can_manage = excluded.can_manage,
    granted_by = auth.uid(),
    updated_at = now();
  insert into public.tikora_admin_audit_log(actor_user_id, action, target_user_id, details)
    values(auth.uid(), 'department_access_granted', target_id,
      jsonb_build_object('department', p_department, 'department_role', p_department_role,
                         'can_view', p_can_view, 'can_manage', p_can_manage));
  return true;
end;
$$;
revoke all on function public.admin_set_department_access(text,text,text,boolean,boolean) from public, anon;
grant execute on function public.admin_set_department_access(text,text,text,boolean,boolean) to authenticated;

create or replace function public.admin_check_department_access(
  p_department text,
  p_action text default 'view'
)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
set row_security = off
as $$
begin
  if auth.uid() is null or p_action not in ('view','manage') then return false; end if;
  if exists (
    select 1 from public.tikora_admins
    where user_id = auth.uid() and role = 'super_admin'
  ) then return true; end if;
  return exists (
    select 1 from public.tikora_admin_department_access a
    where a.user_id = auth.uid()
      and a.department = p_department
      and a.can_view
      and (p_action = 'view' or a.can_manage)
  );
end;
$$;
revoke all on function public.admin_check_department_access(text,text) from public, anon;
grant execute on function public.admin_check_department_access(text,text) to authenticated;

commit;
