begin;

-- Phase 12B.4: audited, two-person department assignment workflow.
-- Department grants are temporary, approved by a different Super Admin,
-- and never writable directly by browser clients.

create table if not exists public.tikora_admin_role_assignment_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role_key text not null references public.tikora_admin_role_catalog(role_key),
  scope_type text not null check (scope_type in ('global','resource')),
  scope_id uuid,
  requested_by uuid not null references auth.users(id),
  requested_at timestamptz not null default now(),
  reason text not null check (char_length(trim(reason)) between 1 and 500),
  requested_expires_at timestamptz not null,
  status text not null default 'pending'
    check (status in ('pending','approved','rejected','expired')),
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  review_reason text,
  assignment_id uuid references public.tikora_admin_role_assignments(id),
  constraint tikora_admin_assignment_request_scope_shape check (
    (scope_type = 'global' and scope_id is null)
    or (scope_type = 'resource' and scope_id is not null)
  ),
  constraint tikora_admin_assignment_request_review_shape check (
    (status = 'pending' and reviewed_by is null and reviewed_at is null and review_reason is null and assignment_id is null)
    or (status = 'approved' and reviewed_by is not null and reviewed_at is not null and assignment_id is not null)
    or (status in ('rejected','expired') and reviewed_by is not null and reviewed_at is not null and nullif(trim(review_reason),'') is not null and assignment_id is null)
  )
);

create index if not exists tikora_admin_assignment_requests_pending_idx
  on public.tikora_admin_role_assignment_requests(requested_at)
  where status = 'pending';

create index if not exists tikora_admin_assignment_requests_user_idx
  on public.tikora_admin_role_assignment_requests(user_id, requested_at desc);

alter table public.tikora_admin_role_assignment_requests enable row level security;
revoke all on table public.tikora_admin_role_assignment_requests from public, anon, authenticated;

create or replace function public.admin_list_role_assignment_requests(p_status text default 'pending')
returns table (
  request_id uuid,
  user_id uuid,
  role_key text,
  scope_type text,
  scope_id uuid,
  reason text,
  requested_by uuid,
  requested_at timestamptz,
  expires_at timestamptz,
  status text,
  reviewed_by uuid,
  reviewed_at timestamptz,
  review_reason text,
  assignment_id uuid
)
language plpgsql
stable
security definer
set search_path = ''
set row_security = off
as $
begin
  if auth.uid() is null or not exists (
    select 1 from public.tikora_admins a
    where a.user_id = auth.uid() and a.role = 'super_admin'
  ) then
    raise exception 'Super Admin authorization required' using errcode = '42501';
  end if;
  if p_status is null or p_status not in ('pending','approved','rejected','expired','all') then
    raise exception 'Invalid assignment request status filter';
  end if;
  return query
  select q.id, q.user_id, q.role_key, q.scope_type, q.scope_id, q.reason,
    q.requested_by, q.requested_at, q.requested_expires_at, q.status,
    q.reviewed_by, q.reviewed_at, q.review_reason, q.assignment_id
  from public.tikora_admin_role_assignment_requests q
  where p_status = 'all' or q.status = p_status
  order by q.requested_at desc
  limit 100;
end;
$;

create or replace function public.admin_list_role_assignments(p_user_id uuid default null)
returns table (
  assignment_id uuid,
  user_id uuid,
  role_key text,
  scope_type text,
  scope_id uuid,
  reason text,
  granted_by uuid,
  created_at timestamptz,
  expires_at timestamptz,
  revoked_at timestamptz,
  revoked_by uuid,
  revocation_reason text
)
language plpgsql
stable
security definer
set search_path = ''
set row_security = off
as $
begin
  if auth.uid() is null or not exists (
    select 1 from public.tikora_admins a
    where a.user_id = auth.uid() and a.role = 'super_admin'
  ) then
    raise exception 'Super Admin authorization required' using errcode = '42501';
  end if;
  return query
  select a.id, a.user_id, a.role_key, a.scope_type, a.scope_id, a.reason,
    a.granted_by, a.created_at, a.expires_at, a.revoked_at, a.revoked_by, a.revocation_reason
  from public.tikora_admin_role_assignments a
  where p_user_id is null or a.user_id = p_user_id
  order by a.created_at desc
  limit 200;
end;
$;

create or replace function public.admin_request_role_assignment(
  p_user_id uuid,
  p_role_key text,
  p_scope_type text,
  p_scope_id uuid,
  p_reason text,
  p_expires_at timestamptz
)
returns uuid
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_actor uuid := auth.uid();
  v_request_id uuid;
begin
  if v_actor is null or not exists (
    select 1 from public.tikora_admins a
    where a.user_id = v_actor and a.role = 'super_admin'
  ) then
    raise exception 'Super Admin authorization required' using errcode = '42501';
  end if;

  if p_user_id is null or p_user_id = v_actor then
    raise exception 'Choose another existing staff account; self-assignment is not permitted';
  end if;
  if not exists (select 1 from auth.users u where u.id = p_user_id) then
    raise exception 'Target account does not exist';
  end if;
  if exists (select 1 from public.tikora_admins a where a.user_id = p_user_id and a.role = 'super_admin') then
    raise exception 'Legacy Super Admin accounts cannot receive department assignments';
  end if;
  if p_role_key is null or not exists (
    select 1 from public.tikora_admin_role_catalog r
    where r.role_key = p_role_key and r.is_active
  ) then
    raise exception 'Unknown or inactive department role';
  end if;
  if p_scope_type is null or p_scope_type not in ('global','resource')
     or (p_scope_type = 'global' and p_scope_id is not null)
     or (p_scope_type = 'resource' and p_scope_id is null) then
    raise exception 'Only valid global or resource scopes are currently supported; queue scopes remain disabled pending a trusted queue registry';
  end if;
  if p_scope_type = 'resource' and not exists (
    select 1
    from public.tikora_admin_role_permissions rp
    join public.tikora_admin_permission_catalog pc on pc.permission_key = rp.permission_key
    where rp.role_key = p_role_key and p_scope_type = any(pc.allowed_scope_types)
  ) then
    raise exception 'This role has no permissions compatible with resource scope';
  end if;
  if nullif(btrim(coalesce(p_reason,'')), '') is null or char_length(p_reason) > 500 then
    raise exception 'A reason of 1 to 500 characters is required';
  end if;
  if p_expires_at is null or p_expires_at <= now() + interval '1 hour'
     or p_expires_at > now() + interval '90 days' then
    raise exception 'Department assignments must expire between one hour and 90 days from now';
  end if;
  if exists (
    select 1 from public.tikora_admin_role_assignment_requests q
    where q.user_id = p_user_id and q.role_key = p_role_key
      and q.scope_type = p_scope_type and q.scope_id is not distinct from p_scope_id
      and q.status = 'pending'
  ) then
    raise exception 'A matching department assignment request is already pending';
  end if;

  insert into public.tikora_admin_role_assignment_requests(
    user_id, role_key, scope_type, scope_id, requested_by, reason, requested_expires_at
  ) values (
    p_user_id, p_role_key, p_scope_type, p_scope_id, v_actor, btrim(p_reason), p_expires_at
  ) returning id into v_request_id;

  insert into public.tikora_admin_audit_log(actor_user_id, action, target_user_id, target_record_id, details)
  values (
    v_actor, 'admin_role_assignment_requested', p_user_id, v_request_id,
    jsonb_build_object('role_key', p_role_key, 'scope_type', p_scope_type, 'scope_id', p_scope_id,
      'reason', btrim(p_reason), 'expires_at', p_expires_at)
  );

  return v_request_id;
end;
$$;

create or replace function public.admin_review_role_assignment_request(
  p_request_id uuid,
  p_decision text,
  p_review_reason text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_actor uuid := auth.uid();
  v_request public.tikora_admin_role_assignment_requests%rowtype;
  v_assignment_id uuid;
  v_reason text := btrim(coalesce(p_review_reason,''));
begin
  if v_actor is null or not exists (
    select 1 from public.tikora_admins a
    where a.user_id = v_actor and a.role = 'super_admin'
  ) then
    raise exception 'Super Admin authorization required' using errcode = '42501';
  end if;
  if p_decision is null or p_decision not in ('approve','reject') then
    raise exception 'Decision must be approve or reject';
  end if;
  if char_length(v_reason) > 500 then
    raise exception 'Review reason is too long';
  end if;

  select * into v_request
  from public.tikora_admin_role_assignment_requests q
  where q.id = p_request_id
  for update;

  if not found then raise exception 'Assignment request not found'; end if;
  if v_request.status <> 'pending' then raise exception 'Assignment request is no longer pending'; end if;
  if v_request.requested_by = v_actor then
    raise exception 'The requesting Super Admin cannot approve or reject their own request' using errcode = '42501';
  end if;

  if v_request.requested_expires_at <= now() then
    update public.tikora_admin_role_assignment_requests
    set status = 'expired', reviewed_by = v_actor, reviewed_at = now(),
        review_reason = 'Request expired before independent review'
    where id = p_request_id;
    insert into public.tikora_admin_audit_log(actor_user_id, action, target_user_id, target_record_id, details)
    values(v_actor, 'admin_role_assignment_expired', v_request.user_id, p_request_id,
      jsonb_build_object('role_key', v_request.role_key));
    return jsonb_build_object('status','expired','assignment_id',null);
  end if;

  if p_decision = 'reject' then
    if v_reason = '' then raise exception 'A reason is required to reject an assignment request'; end if;
    update public.tikora_admin_role_assignment_requests
    set status = 'rejected', reviewed_by = v_actor, reviewed_at = now(), review_reason = v_reason
    where id = p_request_id;
    insert into public.tikora_admin_audit_log(actor_user_id, action, target_user_id, target_record_id, details)
    values(v_actor, 'admin_role_assignment_rejected', v_request.user_id, p_request_id,
      jsonb_build_object('role_key', v_request.role_key, 'reason', v_reason));
    return jsonb_build_object('status','rejected','assignment_id',null);
  end if;

  if exists (select 1 from public.tikora_admins a where a.user_id = v_request.user_id and a.role = 'super_admin') then
    raise exception 'Target became a legacy Super Admin; department assignment is not applicable';
  end if;
  if exists (
    select 1 from public.tikora_admin_role_assignments a
    where a.user_id = v_request.user_id and a.role_key = v_request.role_key
      and a.scope_type = v_request.scope_type and a.scope_id is not distinct from v_request.scope_id
      and a.revoked_at is null and (a.expires_at is null or a.expires_at > now())
  ) then
    raise exception 'An active matching department assignment already exists';
  end if;

  insert into public.tikora_admin_role_assignments(
    user_id, role_key, scope_type, scope_id, granted_by, reason, expires_at
  ) values (
    v_request.user_id, v_request.role_key, v_request.scope_type, v_request.scope_id,
    v_actor, v_request.reason, v_request.requested_expires_at
  ) returning id into v_assignment_id;

  update public.tikora_admin_role_assignment_requests
  set status = 'approved', reviewed_by = v_actor, reviewed_at = now(),
      review_reason = nullif(v_reason,''), assignment_id = v_assignment_id
  where id = p_request_id;

  insert into public.tikora_admin_audit_log(actor_user_id, action, target_user_id, target_record_id, details)
  values(v_actor, 'admin_role_assignment_granted', v_request.user_id, v_assignment_id,
    jsonb_build_object('request_id', p_request_id, 'role_key', v_request.role_key,
      'scope_type', v_request.scope_type, 'scope_id', v_request.scope_id,
      'requested_by', v_request.requested_by, 'reason', v_request.reason,
      'expires_at', v_request.requested_expires_at));

  return jsonb_build_object('status','approved','assignment_id',v_assignment_id);
end;
$$;

create or replace function public.admin_revoke_role_assignment(
  p_assignment_id uuid,
  p_reason text
)
returns boolean
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_actor uuid := auth.uid();
  v_assignment public.tikora_admin_role_assignments%rowtype;
  v_reason text := btrim(coalesce(p_reason,''));
begin
  if v_actor is null or not exists (
    select 1 from public.tikora_admins a
    where a.user_id = v_actor and a.role = 'super_admin'
  ) then
    raise exception 'Super Admin authorization required' using errcode = '42501';
  end if;
  if p_assignment_id is null then raise exception 'Assignment ID is required'; end if;
  if v_reason = '' or char_length(v_reason) > 500 then
    raise exception 'A revocation reason of 1 to 500 characters is required';
  end if;

  select * into v_assignment
  from public.tikora_admin_role_assignments a
  where a.id = p_assignment_id
  for update;
  if not found then raise exception 'Department assignment not found'; end if;
  if v_assignment.revoked_at is not null then raise exception 'Department assignment is already revoked'; end if;

  update public.tikora_admin_role_assignments
  set revoked_at = now(), revoked_by = v_actor, revocation_reason = v_reason
  where id = p_assignment_id and revoked_at is null;

  insert into public.tikora_admin_audit_log(actor_user_id, action, target_user_id, target_record_id, details)
  values(v_actor, 'admin_role_assignment_revoked', v_assignment.user_id, p_assignment_id,
    jsonb_build_object('role_key', v_assignment.role_key, 'scope_type', v_assignment.scope_type,
      'scope_id', v_assignment.scope_id, 'original_grantor', v_assignment.granted_by,
      'original_reason', v_assignment.reason, 'revocation_reason', v_reason));
  return true;
end;
$$;

revoke all on function public.admin_list_role_assignment_requests(text) from public, anon;
revoke all on function public.admin_list_role_assignments(uuid) from public, anon;
revoke all on function public.admin_request_role_assignment(uuid,text,text,uuid,text,timestamptz) from public, anon;
revoke all on function public.admin_review_role_assignment_request(uuid,text,text) from public, anon;
revoke all on function public.admin_revoke_role_assignment(uuid,text) from public, anon;
grant execute on function public.admin_list_role_assignment_requests(text) to authenticated;
grant execute on function public.admin_list_role_assignments(uuid) to authenticated;
grant execute on function public.admin_request_role_assignment(uuid,text,text,uuid,text,timestamptz) to authenticated;
grant execute on function public.admin_review_role_assignment_request(uuid,text,text) to authenticated;
grant execute on function public.admin_revoke_role_assignment(uuid,text) to authenticated;

comment on table public.tikora_admin_role_assignment_requests is
  'Private approval queue for time-limited department assignments. Requester and independent Super Admin reviewer must differ. Direct client access is revoked.';
comment on function public.admin_list_role_assignment_requests(text) is
  'Super Admin-only, bounded view of pending and historical department assignment requests; no direct table access.';
comment on function public.admin_list_role_assignments(uuid) is
  'Super Admin-only, bounded view of department assignment history for operational review and revocation.';
comment on function public.admin_request_role_assignment(uuid,text,text,uuid,text,timestamptz) is
  'Super Admin creates a pending department assignment request; no access is granted until a different Super Admin approves it.';
comment on function public.admin_review_role_assignment_request(uuid,text,text) is
  'Independent Super Admin approves or rejects a pending request. Approval creates the assignment and audit record atomically.';
comment on function public.admin_revoke_role_assignment(uuid,text) is
  'Super Admin immediately revokes an active department assignment with a mandatory reason and audit record.';

commit;
