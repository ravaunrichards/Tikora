begin;

-- TIKORA Administrator Portal: independent organization membership and explicit
-- permission grants. The sole immutable platform owner is resolved by both UID
-- and JWT email, and must retain the existing Super Admin record.
create table if not exists public.tikora_admin_portal_organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 2 and 100),
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.tikora_admin_portal_memberships (
  organization_id uuid not null references public.tikora_admin_portal_organizations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  permissions text[] not null default '{}'::text[],
  is_active boolean not null default true,
  invited_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (organization_id, user_id),
  constraint tikora_admin_portal_membership_permissions_check check (
    permissions <@ array[
      'admin.access.read',
      'accounts.profile.read',
      'moderation.case.read','moderation.case.decide',
      'reports.case.read','reports.case.update',
      'live.room.read','live.room.moderate',
      'verification.case.read','verification.case.review',
      'creator.profile.read',
      'wallet.transaction.read','payments.transaction.read',
      'refund.case.propose','payout.case.read',
      'security.case.read','security.case.update',
      'infrastructure.health.read','platform.config.read',
      'audit.event.read'
    ]::text[]
  )
);

create index if not exists tikora_admin_portal_memberships_user_active_idx
  on public.tikora_admin_portal_memberships(user_id, organization_id)
  where is_active;

create table if not exists public.tikora_admin_portal_audit (
  id bigint generated always as identity primary key,
  organization_id uuid references public.tikora_admin_portal_organizations(id) on delete set null,
  actor_user_id uuid not null references auth.users(id) on delete restrict,
  target_user_id uuid references auth.users(id) on delete set null,
  action text not null check (action in ('organization.created','member.granted','member.updated','member.revoked')),
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists tikora_admin_portal_audit_org_created_idx
  on public.tikora_admin_portal_audit(organization_id, created_at desc);

alter table public.tikora_admin_portal_organizations enable row level security;
alter table public.tikora_admin_portal_organizations force row level security;
alter table public.tikora_admin_portal_memberships enable row level security;
alter table public.tikora_admin_portal_memberships force row level security;
alter table public.tikora_admin_portal_audit enable row level security;
alter table public.tikora_admin_portal_audit force row level security;

revoke all on table public.tikora_admin_portal_organizations from public, anon, authenticated;
revoke all on table public.tikora_admin_portal_memberships from public, anon, authenticated;
revoke all on table public.tikora_admin_portal_audit from public, anon, authenticated;

-- Keep the owner account immutable and prevent any second Super Admin.
create or replace function public.tikora_admin_portal_protect_single_super_admin()
returns trigger
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
begin
  if tg_op = 'DELETE' then
    if old.user_id = '607d1647-5198-4bd9-ad88-d4d7be021dd6'::uuid and old.role = 'super_admin' then
      raise exception 'The immutable TIKORA owner Super Admin cannot be removed' using errcode = '42501';
    end if;
    return old;
  end if;

  if new.role = 'admin' then
    raise exception 'Legacy administrator grants are disabled; use an approved organization membership' using errcode = '42501';
  end if;

  if new.role = 'super_admin' and new.user_id <> '607d1647-5198-4bd9-ad88-d4d7be021dd6'::uuid then
    raise exception 'Only the immutable TIKORA owner may hold Super Admin' using errcode = '42501';
  end if;

  if tg_op = 'UPDATE'
    and old.user_id = '607d1647-5198-4bd9-ad88-d4d7be021dd6'::uuid
    and old.role = 'super_admin'
    and (new.user_id <> old.user_id or new.role <> 'super_admin') then
    raise exception 'The immutable TIKORA owner Super Admin cannot be changed or demoted' using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists tikora_admins_single_super_admin_guard on public.tikora_admins;
create trigger tikora_admins_single_super_admin_guard
before insert or update or delete on public.tikora_admins
for each row execute function public.tikora_admin_portal_protect_single_super_admin();

revoke all on function public.tikora_admin_portal_protect_single_super_admin() from public,anon,authenticated;

create or replace function public.tikora_admin_portal_is_owner()
returns boolean
language sql
stable
security definer
set search_path = ''
set row_security = off
as $$
  select auth.uid() = '607d1647-5198-4bd9-ad88-d4d7be021dd6'::uuid
    and lower(coalesce(auth.jwt() ->> 'email','')) = 'ravaunrichards565@gmail.com'
    and exists (
      select 1 from public.tikora_admins a
      where a.user_id = auth.uid() and a.role = 'super_admin'
    );
$$;

-- Extend the canonical resolver in place so existing database dependencies
-- continue to resolve the same function OID. Organization grants are limited
-- to permissions in the existing catalogue and its allowed scope types.
create or replace function public.tikora_admin_has_permission(
  p_permission_key text,
  p_scope_type text default 'global',
  p_scope_id uuid default null
)
returns boolean
language sql
stable
security definer
set search_path = ''
set row_security = off
as $$
  select
    auth.uid() is not null
    and p_permission_key is not null
    and p_scope_type in ('global','queue','resource')
    and ((p_scope_type = 'global' and p_scope_id is null)
      or (p_scope_type in ('queue','resource') and p_scope_id is not null))
    and exists (
      select 1 from public.tikora_admin_permission_catalog pc
      where pc.permission_key = p_permission_key
        and p_scope_type = any(pc.allowed_scope_types)
    )
    and (
      exists (
        select 1 from public.tikora_admins a
        where a.user_id = auth.uid() and a.role = 'super_admin'
      )
      or (
        exists (
          select 1
          from public.tikora_admin_role_assignments a
          join public.tikora_admin_role_catalog rc on rc.role_key = a.role_key and rc.is_active
          join public.tikora_admin_role_permissions rp on rp.role_key = a.role_key
          join public.tikora_admin_permission_catalog pc on pc.permission_key = rp.permission_key
          where a.user_id = auth.uid()
            and exists (select 1 from public.tikora_admin_portal_memberships m where m.user_id = auth.uid() and m.is_active)
            and a.revoked_at is null
            and (a.expires_at is null or a.expires_at > now())
            and rp.permission_key = p_permission_key
            and rp.effect = 'grant'
            and (
              a.scope_type = 'global'
              or (a.scope_type = p_scope_type and a.scope_id = p_scope_id
                and a.scope_key = pc.scope_key)
            )
        )
        and not exists (
          select 1
          from public.tikora_admin_role_assignments a
          join public.tikora_admin_role_catalog rc on rc.role_key = a.role_key and rc.is_active
          join public.tikora_admin_role_permissions rp on rp.role_key = a.role_key
          join public.tikora_admin_permission_catalog pc on pc.permission_key = rp.permission_key
          where a.user_id = auth.uid()
            and exists (select 1 from public.tikora_admin_portal_memberships m where m.user_id = auth.uid() and m.is_active)
            and a.revoked_at is null
            and (a.expires_at is null or a.expires_at > now())
            and rp.permission_key = p_permission_key
            and rp.effect = 'deny'
            and (
              a.scope_type = 'global'
              or (a.scope_type = p_scope_type and a.scope_id = p_scope_id
                and a.scope_key = pc.scope_key)
            )
        )
      )
      or exists (
        select 1
        from public.tikora_admin_portal_memberships m
        where m.user_id = auth.uid()
          and m.is_active
          and p_permission_key = any(m.permissions)
      )
    );
$$;

create or replace function public.admin_portal_access_context()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_user uuid := auth.uid();
  v_result jsonb;
begin
  if v_user is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  if not (
    exists (select 1 from public.tikora_admins a where a.user_id = auth.uid() and a.role = 'super_admin')
    or exists (select 1 from public.tikora_admin_portal_memberships m where m.user_id = auth.uid() and m.is_active)
  ) then
    raise exception 'Administrator or approved organization membership required' using errcode = '42501';
  end if;

  if public.tikora_admin_portal_is_owner() then
    return jsonb_build_object(
      'user_id',v_user,
      'is_owner',true,
      'organizations','[]'::jsonb,
      'permissions',coalesce((
        select jsonb_agg(permission_key order by permission_key)
        from public.tikora_admin_permission_catalog
      ),'[]'::jsonb)
    );
  end if;

  select jsonb_build_object(
    'user_id',v_user,
    'is_owner',false,
    'organizations',coalesce(jsonb_agg(jsonb_build_object(
      'organization_id',o.id,
      'organization_name',o.name,
      'permissions',to_jsonb(m.permissions)
    ) order by o.name),'[]'::jsonb),
    'permissions',coalesce((
      select jsonb_agg(distinct p order by p)
      from public.tikora_admin_portal_memberships m2,
           lateral unnest(m2.permissions) p
      where m2.user_id = v_user and m2.is_active
    ),'[]'::jsonb)
  )
  into v_result
  from public.tikora_admin_portal_memberships m
  join public.tikora_admin_portal_organizations o on o.id = m.organization_id
  where m.user_id = v_user and m.is_active;

  return coalesce(v_result,jsonb_build_object(
    'user_id',v_user,'is_owner',false,'organizations','[]'::jsonb,'permissions','[]'::jsonb
  ));
end;
$$;

create or replace function public.admin_portal_create_organization(p_name text)
returns uuid
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_id uuid;
  v_name text := trim(coalesce(p_name,''));
begin
  if not public.tikora_admin_portal_is_owner() or not exists (select 1 from public.tikora_admins a where a.user_id = auth.uid() and a.role = 'super_admin') then
    raise exception 'Owner authorization required' using errcode = '42501';
  end if;
  if char_length(v_name) < 2 or char_length(v_name) > 100 then
    raise exception 'Organization name must be between 2 and 100 characters';
  end if;
  insert into public.tikora_admin_portal_organizations(name,created_by)
  values (v_name,auth.uid()) returning id into v_id;
  insert into public.tikora_admin_portal_audit(organization_id,actor_user_id,action,details)
  values (v_id,auth.uid(),'organization.created',jsonb_build_object('name',v_name));
  return v_id;
end;
$$;

create or replace function public.admin_portal_list_organizations()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
set row_security = off
as $$
begin
  if not public.tikora_admin_portal_is_owner() or not exists (select 1 from public.tikora_admins a where a.user_id = auth.uid() and a.role = 'super_admin') then
    raise exception 'Owner authorization required' using errcode = '42501';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id',o.id,'name',o.name,'created_at',o.created_at,
      'member_count',(select count(*) from public.tikora_admin_portal_memberships m where m.organization_id=o.id and m.is_active)
    ) order by o.created_at desc)
    from public.tikora_admin_portal_organizations o
  ),'[]'::jsonb);
end;
$$;

create or replace function public.admin_portal_list_members(p_organization_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
set row_security = off
as $$
begin
  if not public.tikora_admin_portal_is_owner() or not exists (select 1 from public.tikora_admins a where a.user_id = auth.uid() and a.role = 'super_admin') then
    raise exception 'Owner authorization required' using errcode = '42501';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'user_id',m.user_id,'email',u.email,'permissions',to_jsonb(m.permissions),
      'is_active',m.is_active,'created_at',m.created_at,'updated_at',m.updated_at
    ) order by u.email)
    from public.tikora_admin_portal_memberships m
    join auth.users u on u.id=m.user_id
    where m.organization_id=p_organization_id
  ),'[]'::jsonb);
end;
$$;

create or replace function public.admin_portal_set_member(
  p_organization_id uuid,
  p_email text,
  p_permissions text[],
  p_is_active boolean default true
)
returns void
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_user_id uuid;
  v_permissions text[] := coalesce(p_permissions,'{}'::text[]);
  v_action text;
begin
  if not public.tikora_admin_portal_is_owner() or not exists (select 1 from public.tikora_admins a where a.user_id = auth.uid() and a.role = 'super_admin') then
    raise exception 'Owner authorization required' using errcode = '42501';
  end if;
  if not exists(select 1 from public.tikora_admin_portal_organizations o where o.id=p_organization_id) then
    raise exception 'Organization not found';
  end if;
  if lower(trim(coalesce(p_email,''))) = 'ravaunrichards565@gmail.com' then
    raise exception 'The immutable owner cannot be assigned as an organization member';
  end if;
  if cardinality(v_permissions) <> cardinality(array(select distinct unnest(v_permissions))) then
    raise exception 'Duplicate permissions are not allowed';
  end if;
  if not (v_permissions <@ array[
    'admin.access.read','accounts.profile.read','moderation.case.read','moderation.case.decide',
    'reports.case.read','reports.case.update','live.room.read','live.room.moderate',
    'verification.case.read','verification.case.review','creator.profile.read',
    'wallet.transaction.read','payments.transaction.read','refund.case.propose','payout.case.read',
    'security.case.read','security.case.update','infrastructure.health.read','platform.config.read','audit.event.read'
  ]::text[]) then
    raise exception 'One or more permissions are not in the approved permission catalogue';
  end if;
  select u.id into v_user_id from auth.users u
  where lower(u.email)=lower(trim(p_email)) limit 1;
  if v_user_id is null then
    raise exception 'No existing TIKORA account matches that email. The person must sign in once before access is granted.';
  end if;
  if v_user_id = '607d1647-5198-4bd9-ad88-d4d7be021dd6'::uuid then
    raise exception 'The immutable owner cannot be assigned as an organization member';
  end if;
  select case when exists (
    select 1 from public.tikora_admin_portal_memberships m
    where m.organization_id=p_organization_id and m.user_id=v_user_id
  ) then 'member.updated' else 'member.granted' end into v_action;

  insert into public.tikora_admin_portal_memberships(
    organization_id,user_id,permissions,is_active,invited_by
  ) values (
    p_organization_id,v_user_id,v_permissions,coalesce(p_is_active,true),auth.uid()
  )
  on conflict (organization_id,user_id) do update
  set permissions=excluded.permissions,
      is_active=excluded.is_active,
      updated_at=now();

  insert into public.tikora_admin_portal_audit(
    organization_id,actor_user_id,target_user_id,action,details
  ) values (
    p_organization_id,auth.uid(),v_user_id,
    case when p_is_active then v_action else 'member.revoked' end,
    jsonb_build_object('email',lower(trim(p_email)),'permissions',to_jsonb(v_permissions),'is_active',coalesce(p_is_active,true))
  );
end;
$$;

revoke all on function public.tikora_admin_portal_is_owner() from public,anon;
revoke all on function public.admin_portal_access_context() from public,anon;
revoke all on function public.admin_portal_create_organization(text) from public,anon;
revoke all on function public.admin_portal_list_organizations() from public,anon;
revoke all on function public.admin_portal_list_members(uuid) from public,anon;
revoke all on function public.admin_portal_set_member(uuid,text,text[],boolean) from public,anon;

grant execute on function public.tikora_admin_portal_is_owner() to authenticated;
grant execute on function public.admin_portal_access_context() to authenticated;
grant execute on function public.admin_portal_create_organization(text) to authenticated;
grant execute on function public.admin_portal_list_organizations() to authenticated;
grant execute on function public.admin_portal_list_members(uuid) to authenticated;
grant execute on function public.admin_portal_set_member(uuid,text,text[],boolean) to authenticated;
grant execute on function public.tikora_admin_has_permission(text,text,uuid) to authenticated;

comment on table public.tikora_admin_portal_memberships is
  'Explicit organization-scoped Administrator Portal permissions. Membership never grants Super Admin or legacy admin status.';
comment on function public.tikora_admin_portal_is_owner() is
  'Immutable TIKORA owner check requires the fixed account UUID, matching JWT email, and existing Super Admin record.';
comment on function public.admin_portal_set_member(uuid,text,text[],boolean) is
  'Owner-only membership grant/revocation; permissions are validated against a fixed allowlist and audited.';

commit;
