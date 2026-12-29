-- Admin-only Promote queues and coupon authoring.
begin;
create or replace function public.admin_promote_list_campaigns()
returns table(campaign_id uuid,owner_username text,platform text,target_url text,objective text,budget_coins bigint,created_at timestamptz)
language plpgsql stable security definer set search_path = '' set row_security = off as $$
begin
 perform public.require_tikora_admin();
 return query select c.id,p.username,c.platform,c.target_url,c.objective,c.budget_coins,c.created_at
 from public.promote_campaigns c join public.profiles p on p.id=c.user_id
 where c.status='pending_review' order by c.created_at asc limit 100;
end; $$;
revoke all on function public.admin_promote_list_campaigns() from public,anon;
grant execute on function public.admin_promote_list_campaigns() to authenticated;

create or replace function public.admin_promote_list_task_claims()
returns table(claim_id uuid,claimant_username text,task_title text,reward_coins bigint,submitted_at timestamptz,proof_url text)
language plpgsql stable security definer set search_path = '' set row_security = off as $$
begin
 perform public.require_tikora_admin();
 return query select cl.id,p.username,t.title,t.reward_coins,cl.submitted_at,cl.proof_url
 from public.promote_task_claims cl join public.promote_tasks t on t.id=cl.task_id join public.profiles p on p.id=cl.user_id
 where cl.status='submitted' order by cl.submitted_at asc limit 100;
end; $$;
revoke all on function public.admin_promote_list_task_claims() from public,anon;
grant execute on function public.admin_promote_list_task_claims() to authenticated;

create or replace function public.admin_promote_list_referrals()
returns table(referral_id uuid,referrer_username text,referred_username text,status text,created_at timestamptz)
language plpgsql stable security definer set search_path = '' set row_security = off as $$
begin
 perform public.require_tikora_admin();
 return query select r.id,referrer.username,referred.username,r.status,r.created_at
 from public.promote_referrals r join public.profiles referrer on referrer.id=r.referrer_user_id
 join public.profiles referred on referred.id=r.referred_user_id
 where r.status in ('registered','verified') order by r.created_at asc limit 200;
end; $$;
revoke all on function public.admin_promote_list_referrals() from public,anon;
grant execute on function public.admin_promote_list_referrals() to authenticated;

create or replace function public.admin_promote_save_coupon(
 p_code text,p_bonus_coins bigint,p_active boolean,p_starts_at timestamptz,p_ends_at timestamptz,p_max_redemptions integer
) returns uuid language plpgsql security definer set search_path = '' set row_security = off as $$
declare v_id uuid:=gen_random_uuid();
begin
 perform public.require_tikora_admin();
 if upper(trim(p_code)) !~ '^[A-Z0-9_-]{4,40}$' or p_bonus_coins not between 1 and 1000000 then raise exception 'Invalid coupon code or bonus'; end if;
 if p_ends_at is not null and p_ends_at<=p_starts_at then raise exception 'Coupon end must follow its start'; end if;
 insert into public.promote_coupons(id,code,bonus_coins,active,starts_at,ends_at,max_redemptions)
 values(v_id,upper(trim(p_code)),p_bonus_coins,p_active,p_starts_at,p_ends_at,p_max_redemptions);
 insert into public.tikora_admin_audit_log(actor_user_id,action,target_record_id,details)
 values(auth.uid(),'promote_coupon_created',v_id,jsonb_build_object('code',upper(trim(p_code)),'bonus_coins',p_bonus_coins,'active',p_active));
 return v_id;
end; $$;
revoke all on function public.admin_promote_save_coupon(text,bigint,boolean,timestamptz,timestamptz,integer) from public,anon;
grant execute on function public.admin_promote_save_coupon(text,bigint,boolean,timestamptz,timestamptz,integer) to authenticated;
commit;
