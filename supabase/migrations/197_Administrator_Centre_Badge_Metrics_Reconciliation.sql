begin;
create or replace function public.admin_portal_console_snapshot()
returns jsonb language plpgsql stable security definer set search_path='' set row_security=off
as $$
declare v jsonb;
begin
 if not exists(select 1 from public.tikora_admin_portal_memberships m where m.user_id=auth.uid() and m.is_active) then perform public.require_tikora_admin(); end if;
 if not public.tikora_admin_portal_is_owner() then raise exception 'Owner authorization required' using errcode='42501'; end if;
 select jsonb_build_object(
  'accounts',(select count(*) from auth.users),
  'active_accounts',(select count(*) from auth.users u left join public.account_lifecycle l on l.user_id=u.id where coalesce(l.status,'active')='active'),
  'banned_accounts',(select count(*) from public.account_lifecycle where status='banned'),
  'live_now',(select count(*) from public.live_rooms where status='live' and ended_at is null),
  'posts',(select count(*) from public.posts),
  'open_reports',(select count(*) from public.tikora_user_reports where status in ('open','reviewing')),
  'pending_verifications',(select count(*) from public.account_verification_applications where status in ('pending','needs_information')),
  'active_verified',(select count(distinct user_id) from (select user_id from public.verified_creator_accounts union select user_id from public.account_verification_badges where expires_at is null or expires_at>now()) vusers),
  'active_live_pro',(select count(distinct user_id) from (select user_id from public.user_badges where badge_id='live_pro' union select user_id from public.live_pro_memberships where status='active' and (ends_at is null or ends_at>now())) pusers),
  'pending_appeals',(select (select count(*) from public.account_verification_appeals where status='pending')+(select count(*) from public.live_pro_appeals where status='pending')),
  'gifters',(select count(*) from public.gifter_progress),
  'gifts',(select count(*) from public.gifts),
  'pending_role_approvals',(select count(*) from public.tikora_admin_role_assignment_requests where status='pending'),
  'pending_worker_requests',(select count(*) from public.tikora_admin_portal_action_requests where status='pending'),
  'merchant_count',(select count(*) from public.payment_provider_activation),
  'daily',coalesce((select jsonb_agg(jsonb_build_object('day',d::date,'signups',(select count(*) from auth.users u where u.created_at>=d and u.created_at<d+interval '1 day'),'gifts',(select count(*) from public.gift_events ge where ge.created_at>=d and ge.created_at<d+interval '1 day'),'lives',(select count(*) from public.live_rooms lr where lr.created_at>=d and lr.created_at<d+interval '1 day')) order by d) from generate_series(date_trunc('day',now())-interval '6 days',date_trunc('day',now()),interval '1 day') d),'[]'::jsonb),
  'updated_at',now()
 ) into v;
 return v;
end $$;
revoke all on function public.admin_portal_console_snapshot() from public,anon;
grant execute on function public.admin_portal_console_snapshot() to authenticated;
commit;