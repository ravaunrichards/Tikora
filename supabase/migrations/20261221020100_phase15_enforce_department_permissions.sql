begin;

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
    where user_id = auth.uid() and role in ('super_admin','admin')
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
  if not public.admin_check_department_access('users','manage') then
    raise exception 'User Management permission required' using errcode='42501';
  end if;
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
  if not public.admin_check_department_access('reports_appeals','manage') then
    raise exception 'Reports & Appeals permission required' using errcode='42501';
  end if;
  if p_status not in ('open','reviewing','resolved','dismissed') then
    raise exception 'Invalid report status';
  end if;
  update public.tikora_user_reports set status=p_status where id=p_report_id;
  if not found then return false; end if;
  insert into public.tikora_admin_audit_log(actor_user_id,action,target_record_id,details)
  values(auth.uid(),'report_status_changed',p_report_id,jsonb_build_object('status',p_status));
  return true;
end;
$$;
revoke all on function public.admin_update_report(uuid,text) from public, anon;
grant execute on function public.admin_update_report(uuid,text) to authenticated;

commit;
