begin;

-- Phase 12 RBAC foundation. This is additive: the legacy tikora_admins
-- table, role constraint, require_tikora_admin() and existing RPC contracts
-- remain unchanged until each operation is migrated and tested separately.

create table if not exists public.tikora_admin_role_catalog (
  role_key text primary key,
  display_name text not null,
  description text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  constraint tikora_admin_role_catalog_key_check check (
    role_key in (
      'platform_administrator',
      'moderator',
      'finance_staff',
      'verification_reviewer',
      'creator_business_support',
      'security_analyst',
      'read_only_auditor',
      'infrastructure_operator'
    )
  )
);

create table if not exists public.tikora_admin_permission_catalog (
  permission_key text primary key,
  department text not null,
  description text not null,
  allowed_scope_types text[] not null default array['global']::text[],
  created_at timestamptz not null default now(),
  constraint tikora_admin_permission_scope_check check (
    cardinality(allowed_scope_types) > 0
    and allowed_scope_types <@ array['global','queue','resource']::text[]
  )
);

create table if not exists public.tikora_admin_role_permissions (
  role_key text not null references public.tikora_admin_role_catalog(role_key) on delete cascade,
  permission_key text not null references public.tikora_admin_permission_catalog(permission_key) on delete cascade,
  effect text not null default 'grant' check (effect in ('grant','deny')),
  created_at timestamptz not null default now(),
  primary key (role_key, permission_key)
);

create table if not exists public.tikora_admin_role_assignments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role_key text not null references public.tikora_admin_role_catalog(role_key),
  scope_type text not null check (scope_type in ('global','queue','resource')),
  scope_id uuid,
  granted_by uuid references auth.users(id) on delete set null,
  reason text not null check (char_length(trim(reason)) between 1 and 500),
  created_at timestamptz not null default now(),
  expires_at timestamptz,
  revoked_at timestamptz,
  revoked_by uuid references auth.users(id) on delete set null,
  revocation_reason text,
  constraint tikora_admin_assignment_scope_shape check (
    (scope_type = 'global' and scope_id is null)
    or (scope_type in ('queue','resource') and scope_id is not null)
  ),
  constraint tikora_admin_assignment_expiry check (
    expires_at is null or expires_at > created_at
  ),
  constraint tikora_admin_assignment_revocation check (
    (revoked_at is null and revoked_by is null and revocation_reason is null)
    or (revoked_at is not null and revoked_by is not null and nullif(trim(revocation_reason),'') is not null)
  )
);

create index if not exists tikora_admin_role_assignments_user_active_idx
  on public.tikora_admin_role_assignments(user_id, role_key, scope_type, scope_id)
  where revoked_at is null;

create index if not exists tikora_admin_role_assignments_expiry_idx
  on public.tikora_admin_role_assignments(expires_at)
  where revoked_at is null and expires_at is not null;

alter table public.tikora_admin_role_catalog enable row level security;
alter table public.tikora_admin_permission_catalog enable row level security;
alter table public.tikora_admin_role_permissions enable row level security;
alter table public.tikora_admin_role_assignments enable row level security;

-- Browser clients receive no direct table access. Access is through narrow,
-- authenticated RPCs below; no service-role or provider secret is exposed.
revoke all on table public.tikora_admin_role_catalog from public, anon, authenticated;
revoke all on table public.tikora_admin_permission_catalog from public, anon, authenticated;
revoke all on table public.tikora_admin_role_permissions from public, anon, authenticated;
revoke all on table public.tikora_admin_role_assignments from public, anon, authenticated;

insert into public.tikora_admin_role_catalog(role_key, display_name, description)
values
  ('platform_administrator','Platform Administrator','Assigned operational departments only; no implicit finance, evidence or secret access.'),
  ('moderator','Moderator','Assigned content, report and LIVE safety queues.'),
  ('finance_staff','Finance Staff','Assigned recharge, payment, refund and payout operational records.'),
  ('verification_reviewer','Verification Reviewer','Assigned verification applications and minimum necessary evidence.'),
  ('creator_business_support','Creator and Business Support','Limited creator and business profile support.'),
  ('security_analyst','Security Analyst','Assigned security signals and incident cases.'),
  ('read_only_auditor','Read-only Auditor','Approved redacted audit and operational read-only views.'),
  ('infrastructure_operator','Infrastructure Operator','Service health and approved infrastructure runbooks.')
on conflict (role_key) do update
set display_name = excluded.display_name,
    description = excluded.description,
    is_active = true;

insert into public.tikora_admin_permission_catalog(permission_key, department, description, allowed_scope_types)
values
  ('admin.access.read','admin','Read the caller own staff access context.',array['global']),
  ('accounts.profile.read','accounts','Read a minimised account profile summary.',array['global','queue','resource']),
  ('moderation.case.read','moderation','Read assigned moderation cases.',array['queue','resource']),
  ('moderation.case.decide','moderation','Submit a moderation decision for an assigned case.',array['queue','resource']),
  ('reports.case.read','reports','Read assigned reports and complaints.',array['queue','resource']),
  ('reports.case.update','reports','Update an assigned report workflow.',array['queue','resource']),
  ('live.room.read','live','Read LIVE room operational state.',array['global','queue','resource']),
  ('live.room.moderate','live','Perform approved moderation in an assigned LIVE room.',array['queue','resource']),
  ('verification.case.read','verification','Read assigned verification cases.',array['queue','resource']),
  ('verification.case.review','verification','Submit a verification review decision.',array['queue','resource']),
  ('creator.profile.read','creator_support','Read permitted creator and business profile summaries.',array['queue','resource']),
  ('wallet.transaction.read','finance','Read permitted wallet transaction summaries.',array['global','queue','resource']),
  ('payments.transaction.read','finance','Read permitted payment and reconciliation summaries.',array['global','queue','resource']),
  ('refund.case.propose','finance','Propose a refund through the canonical payment workflow.',array['queue','resource']),
  ('payout.case.read','finance','Read permitted payout case status.',array['global','queue','resource']),
  ('security.case.read','security','Read assigned security incident cases.',array['queue','resource']),
  ('security.case.update','security','Update assigned security incident workflow.',array['queue','resource']),
  ('infrastructure.health.read','infrastructure','Read approved service health summaries.',array['global']),
  ('platform.config.read','platform','Read non-secret platform configuration summaries.',array['global']),
  ('audit.event.read','audit','Read redacted administrative audit events.',array['global','queue','resource'])
on conflict (permission_key) do update
set department = excluded.department,
    description = excluded.description,
    allowed_scope_types = excluded.allowed_scope_types;

insert into public.tikora_admin_role_permissions(role_key, permission_key, effect)
values
  ('platform_administrator','admin.access.read','grant'),
  ('platform_administrator','accounts.profile.read','grant'),
  ('platform_administrator','reports.case.read','grant'),
  ('platform_administrator','live.room.read','grant'),
  ('platform_administrator','infrastructure.health.read','grant'),
  ('moderator','admin.access.read','grant'),
  ('moderator','moderation.case.read','grant'),
  ('moderator','moderation.case.decide','grant'),
  ('moderator','reports.case.read','grant'),
  ('moderator','reports.case.update','grant'),
  ('moderator','live.room.read','grant'),
  ('moderator','live.room.moderate','grant'),
  ('finance_staff','admin.access.read','grant'),
  ('finance_staff','wallet.transaction.read','grant'),
  ('finance_staff','payments.transaction.read','grant'),
  ('finance_staff','refund.case.propose','grant'),
  ('finance_staff','payout.case.read','grant'),
  ('verification_reviewer','admin.access.read','grant'),
  ('verification_reviewer','verification.case.read','grant'),
  ('verification_reviewer','verification.case.review','grant'),
  ('creator_business_support','admin.access.read','grant'),
  ('creator_business_support','creator.profile.read','grant'),
  ('security_analyst','admin.access.read','grant'),
  ('security_analyst','security.case.read','grant'),
  ('security_analyst','security.case.update','grant'),
  ('read_only_auditor','admin.access.read','grant'),
  ('read_only_auditor','audit.event.read','grant'),
  ('read_only_auditor','infrastructure.health.read','grant'),
  ('infrastructure_operator','admin.access.read','grant'),
  ('infrastructure_operator','infrastructure.health.read','grant'),
  ('infrastructure_operator','platform.config.read','grant')
on conflict (role_key, permission_key) do update
set effect = excluded.effect;

-- Super Admin is still sourced only from the existing, protected legacy grant.
-- The function returns false for unknown permissions and fails closed for
-- missing, expired, revoked, malformed or out-of-scope assignments.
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
      select 1
      from public.tikora_admin_permission_catalog pc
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
          join public.tikora_admin_role_permissions rp on rp.role_key = a.role_key
          where a.user_id = auth.uid()
            and a.revoked_at is null
            and (a.expires_at is null or a.expires_at > now())
            and rp.permission_key = p_permission_key
            and rp.effect = 'grant'
            and (
              a.scope_type = 'global'
              or (a.scope_type = p_scope_type and a.scope_id = p_scope_id)
            )
        )
        and not exists (
          select 1
          from public.tikora_admin_role_assignments a
          join public.tikora_admin_role_permissions rp on rp.role_key = a.role_key
          where a.user_id = auth.uid()
            and a.revoked_at is null
            and (a.expires_at is null or a.expires_at > now())
            and rp.permission_key = p_permission_key
            and rp.effect = 'deny'
            and (
              a.scope_type = 'global'
              or (a.scope_type = p_scope_type and a.scope_id = p_scope_id)
            )
        )
      )
    );
$$;

create or replace function public.admin_get_access_context()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_user_id uuid := auth.uid();
  v_is_super_admin boolean := false;
  v_is_legacy_admin boolean := false;
  v_permissions jsonb := '[]'::jsonb;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  select exists (
    select 1 from public.tikora_admins a
    where a.user_id = v_user_id and a.role = 'super_admin'
  ) into v_is_super_admin;

  select exists (
    select 1 from public.tikora_admins a
    where a.user_id = v_user_id and a.role in ('admin','super_admin')
  ) into v_is_legacy_admin;

  if v_is_super_admin then
    select coalesce(jsonb_agg(jsonb_build_object(
      'permission_key', pc.permission_key,
      'scope_type', 'global',
      'scope_id', null,
      'role_key', 'super_admin'
    ) order by pc.permission_key), '[]'::jsonb)
    into v_permissions
    from public.tikora_admin_permission_catalog pc;
  else
    select coalesce(jsonb_agg(jsonb_build_object(
      'permission_key', grants.permission_key,
      'scope_type', grants.scope_type,
      'scope_id', grants.scope_id,
      'role_key', grants.role_key
    ) order by grants.permission_key, grants.scope_type, grants.scope_id), '[]'::jsonb)
    into v_permissions
    from (
      select distinct pc.permission_key, a.scope_type, a.scope_id, a.role_key
      from public.tikora_admin_role_assignments a
      join public.tikora_admin_role_permissions rp on rp.role_key = a.role_key
      join public.tikora_admin_permission_catalog pc on pc.permission_key = rp.permission_key
      where a.user_id = v_user_id
        and a.revoked_at is null
        and (a.expires_at is null or a.expires_at > now())
        and rp.effect = 'grant'
        and (
          a.scope_type = 'global'
          or a.scope_type = any(pc.allowed_scope_types)
        )
        and not exists (
          select 1
          from public.tikora_admin_role_assignments denied
          join public.tikora_admin_role_permissions deny_rp on deny_rp.role_key = denied.role_key
          where denied.user_id = v_user_id
            and denied.revoked_at is null
            and (denied.expires_at is null or denied.expires_at > now())
            and deny_rp.permission_key = rp.permission_key
            and deny_rp.effect = 'deny'
            and (
              denied.scope_type = 'global'
              or (denied.scope_type = a.scope_type and denied.scope_id = a.scope_id)
            )
        )
    ) grants;
  end if;

  return jsonb_build_object(
    'user_id', v_user_id,
    'is_legacy_admin', v_is_legacy_admin,
    'is_super_admin', v_is_super_admin,
    'permissions', v_permissions
  );
end;
$$;

revoke all on function public.tikora_admin_has_permission(text,text,uuid) from public, anon;
grant execute on function public.tikora_admin_has_permission(text,text,uuid) to authenticated;
revoke all on function public.admin_get_access_context() from public, anon;
grant execute on function public.admin_get_access_context() to authenticated;

comment on table public.tikora_admin_role_assignments is
  'Department-level staff assignments. Mutations must use a reviewed, audited, separation-of-duties workflow; no direct client writes are granted.';
comment on function public.tikora_admin_has_permission(text,text,uuid) is
  'Fail-closed department permission resolver. Legacy Super Admin is recognised; legacy admin does not automatically receive department permissions.';
comment on function public.admin_get_access_context() is
  'Returns only the authenticated caller own role flags and effective scoped permission keys; no email or sensitive account fields.';

commit;
