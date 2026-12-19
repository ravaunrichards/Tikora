begin;

-- Admin-only access to the existing public verification application workflow.
create or replace function public.admin_list_verification_requests()
returns table (
  request_id uuid,
  user_id uuid,
  email text,
  display_name text,
  username text,
  evidence_url text,
  statement text,
  status text,
  review_note text,
  created_at timestamptz,
  reviewed_at timestamptz,
  verified_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
set row_security = off
as $$
begin
  perform public.require_tikora_admin();
  return query
  select r.id, r.user_id, u.email::text, p.display_name, p.username,
    r.evidence_url, r.statement, r.status, r.review_note,
    r.created_at, r.reviewed_at, v.verified_at
  from public.verification_requests r
  join auth.users u on u.id = r.user_id
  left join public.profiles p on p.id = r.user_id
  left join public.verified_creator_accounts v on v.user_id = r.user_id
  order by case when r.status = 'pending' then 0 when r.status = 'approved' then 1 else 2 end,
    r.created_at desc
  limit 250;
end;
$$;
revoke all on function public.admin_list_verification_requests() from public, anon;
grant execute on function public.admin_list_verification_requests() to authenticated;

create or replace function public.admin_review_verification_request(
  p_request_id uuid,
  p_status text,
  p_review_note text default ''
)
returns boolean
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_user_id uuid;
  v_old_status text;
begin
  perform public.require_tikora_admin();
  if p_request_id is null or p_status not in ('approved', 'rejected') then
    raise exception 'Invalid verification review action';
  end if;
  if char_length(coalesce(p_review_note, '')) > 500 then
    raise exception 'Review note must be 500 characters or fewer';
  end if;

  select user_id, status into v_user_id, v_old_status
  from public.verification_requests
  where id = p_request_id
  for update;
  if v_user_id is null then raise exception 'Verification request not found'; end if;
  if v_old_status <> 'pending' then raise exception 'This verification request has already been reviewed'; end if;

  update public.verification_requests
  set status = p_status, review_note = trim(coalesce(p_review_note, '')), reviewed_at = now()
  where id = p_request_id;

  if p_status = 'approved' then
    insert into public.verified_creator_accounts(user_id, verified_at, public_note)
    values (v_user_id, now(), '')
    on conflict (user_id) do nothing;
  end if;

  insert into public.tikora_admin_audit_log(actor_user_id, action, target_user_id, target_record_id, details)
  values (
    auth.uid(),
    case when p_status = 'approved' then 'verification_request_approved' else 'verification_request_rejected' end,
    v_user_id,
    p_request_id,
    jsonb_build_object('review_note', trim(coalesce(p_review_note, '')))
  );
  return true;
end;
$$;
revoke all on function public.admin_review_verification_request(uuid, text, text) from public, anon;
grant execute on function public.admin_review_verification_request(uuid, text, text) to authenticated;

create or replace function public.admin_search_verification_accounts(p_search text)
returns table (
  user_id uuid,
  email text,
  display_name text,
  username text,
  verified_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_search text := trim(coalesce(p_search, ''));
begin
  perform public.require_tikora_admin();
  if char_length(v_search) < 2 then
    raise exception 'Enter at least two characters to search accounts';
  end if;
  return query
  select u.id, u.email::text, p.display_name, p.username, v.verified_at
  from auth.users u
  left join public.profiles p on p.id = u.id
  left join public.verified_creator_accounts v on v.user_id = u.id
  where u.email ilike '%' || v_search || '%'
    or coalesce(p.display_name, '') ilike '%' || v_search || '%'
    or coalesce(p.username, '') ilike '%' || v_search || '%'
  order by (v.verified_at is not null) desc, u.created_at desc
  limit 50;
end;
$$;
revoke all on function public.admin_search_verification_accounts(text) from public, anon;
grant execute on function public.admin_search_verification_accounts(text) to authenticated;

create or replace function public.admin_set_verified_account(
  p_user_id uuid,
  p_verified boolean,
  p_public_note text default ''
)
returns boolean
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
begin
  perform public.require_tikora_admin();
  if p_user_id is null or p_verified is null then
    raise exception 'A target account and verification state are required';
  end if;
  if char_length(coalesce(p_public_note, '')) > 240 then
    raise exception 'Public verification note must be 240 characters or fewer';
  end if;
  if not exists (select 1 from auth.users where id = p_user_id) then
    raise exception 'Tikora account not found';
  end if;

  if p_verified then
    insert into public.verified_creator_accounts(user_id, verified_at, public_note)
    values (p_user_id, now(), trim(coalesce(p_public_note, '')))
    on conflict (user_id) do update
      set public_note = excluded.public_note;
  else
    delete from public.verified_creator_accounts where user_id = p_user_id;
  end if;

  insert into public.tikora_admin_audit_log(actor_user_id, action, target_user_id, details)
  values (
    auth.uid(),
    case when p_verified then 'verification_manually_granted' else 'verification_revoked' end,
    p_user_id,
    jsonb_build_object('public_note', trim(coalesce(p_public_note, '')))
  );
  return true;
end;
$$;
revoke all on function public.admin_set_verified_account(uuid, boolean, text) from public, anon;
grant execute on function public.admin_set_verified_account(uuid, boolean, text) to authenticated;

commit;
