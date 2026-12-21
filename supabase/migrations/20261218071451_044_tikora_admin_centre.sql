begin;

create table if not exists public.tikora_admin_audit_log (
  id bigint generated always as identity primary key,
  actor_user_id uuid references auth.users(id) on delete set null,
  action text not null,
  target_user_id uuid references auth.users(id) on delete set null,
  target_record_id uuid,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
alter table public.tikora_admin_audit_log enable row level security;
revoke all on public.tikora_admin_audit_log from anon, authenticated;

create or replace function public.require_tikora_admin()
returns void
language plpgsql
stable
security definer
set search_path = ''
set row_security = off
as $$
begin
  if auth.uid() is null or not exists (
    select 1 from public.tikora_admins a
    where a.user_id = auth.uid() and a.role in ('admin','super_admin')
  ) then
    raise exception 'Tikora administrator access required' using errcode = '42501';
  end if;
end;
$$;
revoke all on function public.require_tikora_admin() from public, anon;
grant execute on function public.require_tikora_admin() to authenticated;

create or replace function public.admin_get_dashboard()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
set row_security = off
as $$
declare result jsonb;
begin
  perform public.require_tikora_admin();
  select jsonb_build_object(
    'accounts', (select count(*) from auth.users),
    'active_accounts', (select count(*) from auth.users u left join public.account_lifecycle l on l.user_id=u.id where coalesce(l.status,'active')='active'),
    'banned_accounts', (select count(*) from public.account_lifecycle where status='banned'),
    'posts', (select count(*) from public.posts),
    'live_now', (select count(*) from public.live_rooms where status='live' and ended_at is null),
    'open_reports', (select count(*) from public.tikora_user_reports where status in ('open','reviewing')),
    'pending_verifications', (select count(*) from public.verification_requests where status='pending'),
    'admins', (select count(*) from public.tikora_admins),
    'wallet_coins', (select coalesce(sum(coins),0) from public.wallets),
    'recent_reports', (select count(*) from public.tikora_user_reports where created_at >= now()-interval '24 hours')
  ) into result;
  return result;
end;
$$;
revoke all on function public.admin_get_dashboard() from public, anon;
grant execute on function public.admin_get_dashboard() to authenticated;

create or replace function public.admin_list_accounts(p_search text default null)
returns table (
  user_id uuid, email text, display_name text, username text,
  created_at timestamptz, account_status text, admin_role text, wallet_coins bigint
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
  select u.id, u.email::text, p.display_name, p.username, u.created_at,
    coalesce(l.status,'active'),
    a.role,
    coalesce(w.coins,0)
  from auth.users u
  left join public.profiles p on p.id=u.id
  left join public.account_lifecycle l on l.user_id=u.id
  left join public.tikora_admins a on a.user_id=u.id
  left join public.wallets w on w.user_id=u.id
  where p_search is null or p_search='' or
    coalesce(u.email,'') ilike '%'||p_search||'%' or
    coalesce(p.display_name,'') ilike '%'||p_search||'%' or
    coalesce(p.username,'') ilike '%'||p_search||'%'
  order by u.created_at desc
  limit 100;
end;
$$;
revoke all on function public.admin_list_accounts(text) from public, anon;
grant execute on function public.admin_list_accounts(text) to authenticated;

create or replace function public.admin_list_reports()
returns table (
  report_id uuid, reporter_id uuid, reporter_name text,
  reported_user_id uuid, reported_name text,
  reason text, details text, source text, status text, created_at timestamptz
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
  select r.id, r.reporter_id,
    coalesce(rp.display_name,rp.username,'Tikora user'),
    r.reported_user_id,
    coalesce(tp.display_name,tp.username,'Tikora user'),
    r.reason, r.details, r.source, r.status, r.created_at
  from public.tikora_user_reports r
  left join public.profiles rp on rp.id=r.reporter_id
  left join public.profiles tp on tp.id=r.reported_user_id
  order by case when r.status='open' then 0 when r.status='reviewing' then 1 else 2 end, r.created_at desc
  limit 200;
end;
$$;
revoke all on function public.admin_list_reports() from public, anon;
grant execute on function public.admin_list_reports() to authenticated;

create or replace function public.admin_set_account_status(p_user_id uuid, p_status text, p_reason text default null)
returns boolean
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare old_status text;
begin
  perform public.require_tikora_admin();
  if p_user_id is null or p_status not in ('active','banned') then
    raise exception 'Invalid account moderation request';
  end if;
  if p_user_id = auth.uid() then raise exception 'You cannot restrict your own administrator account'; end if;
  if exists (select 1 from public.tikora_admins where user_id=p_user_id and role='super_admin') then
    raise exception 'A Super Admin account cannot be banned from this panel';
  end if;
  if p_status='banned' and nullif(trim(coalesce(p_reason,'')),'') is null then
    raise exception 'A reason is required to ban an account';
  end if;
  if p_reason is not null and char_length(p_reason)>500 then raise exception 'Reason is too long'; end if;
  select status into old_status from public.account_lifecycle where user_id=p_user_id;
  if p_status='banned' then
    insert into public.account_lifecycle(user_id,status,deactivated_at,banned_at,pre_ban_status,moderation_reason,updated_at)
    values(p_user_id,'banned',null,now(),coalesce(old_status,'active'),nullif(trim(p_reason),''),now())
    on conflict(user_id) do update set
      pre_ban_status=case when public.account_lifecycle.status='banned' then public.account_lifecycle.pre_ban_status else public.account_lifecycle.status end,
      status='banned', banned_at=coalesce(public.account_lifecycle.banned_at,now()),
      moderation_reason=excluded.moderation_reason, updated_at=now();
  else
    update public.account_lifecycle set
      status=coalesce(pre_ban_status,'active'),
      deactivated_at=case when coalesce(pre_ban_status,'active')='deactivated' then deactivated_at else null end,
      banned_at=null, pre_ban_status=null, moderation_reason=null, updated_at=now()
    where user_id=p_user_id and status='banned';
  end if;
  insert into public.tikora_admin_audit_log(actor_user_id,action,target_user_id,details)
  values(auth.uid(),case when p_status='banned' then 'account_banned' else 'account_unbanned' end,p_user_id,jsonb_build_object('reason',p_reason));
  return true;
end;
$$;
revoke all on function public.admin_set_account_status(uuid,text,text) from public, anon;
grant execute on function public.admin_set_account_status(uuid,text,text) to authenticated;

create or replace function public.admin_update_report(p_report_id uuid, p_status text)
returns boolean
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
begin
  perform public.require_tikora_admin();
  if p_status not in ('open','reviewing','resolved','dismissed') then raise exception 'Invalid report status'; end if;
  update public.tikora_user_reports set status=p_status where id=p_report_id;
  if not found then return false; end if;
  insert into public.tikora_admin_audit_log(actor_user_id,action,target_record_id,details)
  values(auth.uid(),'report_status_changed',p_report_id,jsonb_build_object('status',p_status));
  return true;
end;
$$;
revoke all on function public.admin_update_report(uuid,text) from public, anon;
grant execute on function public.admin_update_report(uuid,text) to authenticated;

create or replace function public.admin_set_role(p_email text, p_role text)
returns boolean
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare target_id uuid;
begin
  if not exists (select 1 from public.tikora_admins where user_id=auth.uid() and role='super_admin') then
    raise exception 'Super Admin authorization required' using errcode='42501';
  end if;
  if p_role not in ('admin','super_admin','remove') then raise exception 'Invalid admin role'; end if;
  select id into target_id from auth.users
  where lower(email)=lower(trim(p_email)) and email_confirmed_at is not null;
  if target_id is null then raise exception 'No verified account found for that email'; end if;
  if target_id=auth.uid() and p_role='remove' then raise exception 'You cannot remove your own Super Admin access'; end if;
  if p_role='remove' then
    delete from public.tikora_admins where user_id=target_id;
  else
    insert into public.tikora_admins(user_id,role,created_by)
    values(target_id,p_role,auth.uid())
    on conflict(user_id) do update set role=excluded.role, created_by=auth.uid();
  end if;
  insert into public.tikora_admin_audit_log(actor_user_id,action,target_user_id,details)
  values(auth.uid(),'admin_role_changed',target_id,jsonb_build_object('role',p_role));
  return true;
end;
$$;
revoke all on function public.admin_set_role(text,text) from public, anon;
grant execute on function public.admin_set_role(text,text) to authenticated;

create or replace function public.admin_list_audit_log()
returns table(id bigint, actor_email text, action text, target_user_id uuid, details jsonb, created_at timestamptz)
language plpgsql
stable
security definer
set search_path = ''
set row_security = off
as $$
begin
  perform public.require_tikora_admin();
  return query
  select l.id, u.email::text, l.action, l.target_user_id, l.details, l.created_at
  from public.tikora_admin_audit_log l
  left join auth.users u on u.id=l.actor_user_id
  order by l.created_at desc limit 100;
end;
$$;
revoke all on function public.admin_list_audit_log() from public, anon;
grant execute on function public.admin_list_audit_log() to authenticated;

commit;