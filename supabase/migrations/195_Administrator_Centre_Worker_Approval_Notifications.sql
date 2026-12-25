begin;
create table if not exists public.tikora_admin_portal_action_requests(
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null references public.tikora_admin_portal_organizations(id) on delete cascade,
 requester_user_id uuid not null references auth.users(id) on delete cascade,
 action_type text not null check(action_type in ('account_status','verification_badge','live_pro_badge','appeal_decision','gifter_badge','merchant_preferences','gift_publish')),
 target_user_id uuid references auth.users(id) on delete set null,
 request_summary text not null check(char_length(trim(request_summary)) between 5 and 1000),
 status text not null default 'pending' check(status in ('pending','approved','rejected')),
 reviewed_by uuid references auth.users(id) on delete set null,
 reviewed_at timestamptz,
 review_note text not null default '',
 created_at timestamptz not null default now()
);
create index if not exists tikora_admin_portal_action_requests_status_idx on public.tikora_admin_portal_action_requests(status,created_at desc);
alter table public.tikora_admin_portal_action_requests enable row level security;
alter table public.tikora_admin_portal_action_requests force row level security;
revoke all on public.tikora_admin_portal_action_requests from public,anon,authenticated;

create or replace function public.admin_portal_submit_action_request(p_organization_id uuid,p_action_type text,p_target_user_id uuid,p_request_summary text)
returns uuid language plpgsql security definer set search_path='' set row_security=off
as $$
declare v_id uuid; v_required text;
begin
 if not exists(select 1 from public.tikora_admin_portal_memberships m where m.user_id=auth.uid() and m.organization_id=p_organization_id and m.is_active) then perform public.require_tikora_admin(); end if;
 if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
 v_required:=case p_action_type
  when 'account_status' then 'moderation.case.decide'
  when 'verification_badge' then 'verification.case.review'
  when 'live_pro_badge' then 'verification.case.review'
  when 'appeal_decision' then 'verification.case.review'
  when 'gifter_badge' then 'creator.profile.read'
  when 'merchant_preferences' then 'payments.transaction.read'
  when 'gift_publish' then 'admin.access.read'
  else null end;
 if v_required is null then raise exception 'Unsupported approval request type'; end if;
 if not exists(select 1 from public.tikora_admin_portal_memberships m where m.user_id=auth.uid() and m.organization_id=p_organization_id and m.is_active and v_required=any(m.permissions)) then
  raise exception 'Your organization role does not include permission to request this action' using errcode='42501';
 end if;
 if char_length(trim(coalesce(p_request_summary,''))) not between 5 and 1000 then raise exception 'Request summary must be 5 to 1000 characters'; end if;
 if p_target_user_id is not null and not exists(select 1 from auth.users where id=p_target_user_id) then raise exception 'Target account not found'; end if;
 insert into public.tikora_admin_portal_action_requests(organization_id,requester_user_id,action_type,target_user_id,request_summary)
 values(p_organization_id,auth.uid(),p_action_type,p_target_user_id,trim(p_request_summary)) returning id into v_id;
 insert into public.tikora_admin_portal_audit(organization_id,actor_user_id,target_user_id,action,details)
 values(p_organization_id,auth.uid(),p_target_user_id,'action_request.submitted',jsonb_build_object('request_id',v_id,'action_type',p_action_type));
 return v_id;
end $$;

create or replace function public.admin_portal_list_action_requests(p_status text default 'pending')
returns jsonb language plpgsql stable security definer set search_path='' set row_security=off
as $$
begin
 if not exists(select 1 from public.tikora_admin_portal_memberships m where m.user_id=auth.uid() and m.is_active) then perform public.require_tikora_admin(); end if;
 if not public.tikora_admin_portal_is_owner() then raise exception 'Owner authorization required' using errcode='42501'; end if;
 if p_status not in ('pending','approved','rejected','all') then raise exception 'Invalid request status'; end if;
 return coalesce((select jsonb_agg(jsonb_build_object('id',r.id,'organization_id',r.organization_id,'organization_name',o.name,'requester_user_id',r.requester_user_id,'requester_email',u.email,'action_type',r.action_type,'target_user_id',r.target_user_id,'request_summary',r.request_summary,'status',r.status,'created_at',r.created_at,'reviewed_at',r.reviewed_at,'review_note',r.review_note) order by r.created_at desc) from public.tikora_admin_portal_action_requests r join public.tikora_admin_portal_organizations o on o.id=r.organization_id join auth.users u on u.id=r.requester_user_id where p_status='all' or r.status=p_status),'[]'::jsonb);
end $$;

create or replace function public.admin_portal_review_action_request(p_request_id uuid,p_decision text,p_review_note text default '')
returns boolean language plpgsql security definer set search_path='' set row_security=off
as $$
declare v_request public.tikora_admin_portal_action_requests%rowtype;
begin
 if not exists(select 1 from public.tikora_admin_portal_memberships m where m.user_id=auth.uid() and m.is_active) then perform public.require_tikora_admin(); end if;
 if not public.tikora_admin_portal_is_owner() then raise exception 'Owner authorization required' using errcode='42501'; end if;
 if p_decision not in ('approved','rejected') or char_length(coalesce(p_review_note,''))>1000 then raise exception 'Invalid approval decision'; end if;
 select * into v_request from public.tikora_admin_portal_action_requests where id=p_request_id for update;
 if not found or v_request.status<>'pending' then raise exception 'Approval request is no longer pending'; end if;
 update public.tikora_admin_portal_action_requests set status=p_decision,reviewed_by=auth.uid(),reviewed_at=now(),review_note=trim(coalesce(p_review_note,'')) where id=p_request_id;
 insert into public.tikora_admin_portal_audit(organization_id,actor_user_id,target_user_id,action,details)
 values(v_request.organization_id,auth.uid(),v_request.target_user_id,'action_request.'||p_decision,jsonb_build_object('request_id',p_request_id,'action_type',v_request.action_type,'note',p_review_note));
 insert into public.user_notifications(user_id,notification_type,title,body,reference_id)
 values(v_request.requester_user_id,'admin_action_request_'||p_decision,
  case when p_decision='approved' then 'Your admin request was approved' else 'Your admin request was rejected' end,
  left(coalesce(p_review_note,'Your request has been reviewed.'),500),p_request_id);
 return true;
end $$;

revoke all on function public.admin_portal_submit_action_request(uuid,text,uuid,text) from public,anon;
revoke all on function public.admin_portal_list_action_requests(text) from public,anon;
revoke all on function public.admin_portal_review_action_request(uuid,text,text) from public,anon;
grant execute on function public.admin_portal_submit_action_request(uuid,text,uuid,text) to authenticated;
grant execute on function public.admin_portal_list_action_requests(text) to authenticated;
grant execute on function public.admin_portal_review_action_request(uuid,text,text) to authenticated;
commit;