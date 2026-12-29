-- Promote administration: task authoring/review, campaign review/refunds and package catalogue.
begin;

create or replace function public.admin_promote_save_task(
 p_task_id uuid, p_title text, p_description text, p_task_type text,
 p_target_url text, p_reward_coins bigint, p_max_claims integer,
 p_starts_at timestamptz, p_ends_at timestamptz, p_active boolean,
 p_verification_method text
) returns uuid language plpgsql security definer set search_path = '' set row_security = off as $$
declare v_id uuid:=coalesce(p_task_id,gen_random_uuid());
begin
 perform public.require_tikora_admin();
 if nullif(trim(p_title),'') is null or length(p_title)>120 or p_reward_coins not between 1 and 1000000 then raise exception 'Invalid task title or reward'; end if;
 if p_task_type not in ('follow_tikora','view_tikora_content','community_join','creator_feedback','survey','referral') then raise exception 'Unsupported task type'; end if;
 if p_verification_method not in ('server_event','manual_review') then raise exception 'Unsupported verification method'; end if;
 if p_ends_at is not null and p_ends_at<=p_starts_at then raise exception 'End time must follow start time'; end if;
 insert into public.promote_tasks(id,title,description,task_type,target_url,reward_coins,max_claims,starts_at,ends_at,active,verification_method)
 values(v_id,trim(p_title),coalesce(p_description,''),p_task_type,nullif(trim(p_target_url),''),p_reward_coins,p_max_claims,p_starts_at,p_ends_at,coalesce(p_active,false),p_verification_method)
 on conflict(id) do update set title=excluded.title,description=excluded.description,task_type=excluded.task_type,target_url=excluded.target_url,reward_coins=excluded.reward_coins,max_claims=excluded.max_claims,starts_at=excluded.starts_at,ends_at=excluded.ends_at,active=excluded.active,verification_method=excluded.verification_method;
 insert into public.tikora_admin_audit_log(actor_user_id,action,target_record_id,details)
 values(auth.uid(),'promote_task_saved',v_id,jsonb_build_object('active',p_active,'reward_coins',p_reward_coins));
 return v_id;
end; $$;
revoke all on function public.admin_promote_save_task(uuid,text,text,text,text,bigint,integer,timestamptz,timestamptz,boolean,text) from public,anon;
grant execute on function public.admin_promote_save_task(uuid,text,text,text,text,bigint,integer,timestamptz,timestamptz,boolean,text) to authenticated;

create or replace function public.admin_promote_review_task(p_claim_id uuid,p_approve boolean,p_reason text default null)
returns boolean language plpgsql security definer set search_path = '' set row_security = off as $$
declare v_claim public.promote_task_claims%rowtype; v_reward bigint; v_ledger uuid:=gen_random_uuid();
begin
 perform public.require_tikora_admin();
 select * into v_claim from public.promote_task_claims where id=p_claim_id for update;
 if not found or v_claim.status<>'submitted' then raise exception 'Submitted task claim not found'; end if;
 if p_approve then
   select reward_coins into v_reward from public.promote_tasks where id=v_claim.task_id;
   insert into public.promote_coin_wallets(user_id) values(v_claim.user_id) on conflict do nothing;
   update public.promote_coin_wallets set earned_balance=earned_balance+v_reward,updated_at=now() where user_id=v_claim.user_id;
   insert into public.promote_coin_ledger(id,user_id,entry_type,bucket,amount,reference_type,reference_id,idempotency_key,description)
   values(v_ledger,v_claim.user_id,'task_reward','earned',v_reward,'task_claim',v_claim.id,'task-claim:'||v_claim.id::text,'Approved Promote task reward')
   on conflict(user_id,idempotency_key) do nothing;
   update public.promote_task_claims set status='approved',reviewed_at=now(),review_reason=null,reward_ledger_id=v_ledger where id=p_claim_id;
 else
   update public.promote_task_claims set status='rejected',reviewed_at=now(),review_reason=left(coalesce(p_reason,'Task verification not satisfied'),500) where id=p_claim_id;
 end if;
 insert into public.tikora_admin_audit_log(actor_user_id,action,target_user_id,target_record_id,details)
 values(auth.uid(),case when p_approve then 'promote_task_approved' else 'promote_task_rejected' end,v_claim.user_id,p_claim_id,jsonb_build_object('reason',p_reason));
 return true;
end; $$;
revoke all on function public.admin_promote_review_task(uuid,boolean,text) from public,anon;
grant execute on function public.admin_promote_review_task(uuid,boolean,text) to authenticated;

create or replace function public.admin_promote_review_campaign(p_campaign_id uuid,p_status text,p_reason text default null)
returns boolean language plpgsql security definer set search_path = '' set row_security = off as $$
declare v_campaign public.promote_campaigns%rowtype; v_entry record; v_ledger_id uuid;
begin
 perform public.require_tikora_admin();
 if p_status not in ('approved','rejected','scheduled','paused','active','completed') then raise exception 'Unsupported campaign review status'; end if;
 select * into v_campaign from public.promote_campaigns where id=p_campaign_id for update;
 if not found or v_campaign.status not in ('pending_review','approved','scheduled','paused','active') then raise exception 'Campaign is not reviewable'; end if;
 if p_status='rejected' then
   for v_entry in select bucket,(-amount) as credit from public.promote_coin_ledger where reference_type='campaign' and reference_id=p_campaign_id and amount<0 loop
     if v_entry.bucket='purchased' then
       update public.promote_coin_wallets set purchased_balance=purchased_balance+v_entry.credit,updated_at=now() where user_id=v_campaign.user_id;
     elsif v_entry.bucket='earned' then
       update public.promote_coin_wallets set earned_balance=earned_balance+v_entry.credit,updated_at=now() where user_id=v_campaign.user_id;
     else
       update public.promote_coin_wallets set bonus_balance=bonus_balance+v_entry.credit,updated_at=now() where user_id=v_campaign.user_id;
     end if;
     v_ledger_id:=gen_random_uuid();
     insert into public.promote_coin_ledger(id,user_id,entry_type,bucket,amount,reference_type,reference_id,idempotency_key,description)
     values(v_ledger_id,v_campaign.user_id,'refund',v_entry.bucket,v_entry.credit,'campaign',p_campaign_id,'campaign-refund:'||p_campaign_id::text||':'||v_entry.bucket,'Rejected campaign coin refund')
     on conflict(user_id,idempotency_key) do nothing;
   end loop;
 end if;
 update public.promote_campaigns set status=p_status,reviewed_by=auth.uid(),reviewed_at=now(),updated_at=now() where id=p_campaign_id;
 insert into public.tikora_admin_audit_log(actor_user_id,action,target_user_id,target_record_id,details)
 values(auth.uid(),'promote_campaign_status_changed',v_campaign.user_id,p_campaign_id,jsonb_build_object('status',p_status,'reason',p_reason));
 return true;
end; $$;
revoke all on function public.admin_promote_review_campaign(uuid,text,text) from public,anon;
grant execute on function public.admin_promote_review_campaign(uuid,text,text) to authenticated;

create or replace function public.admin_promote_save_package(
 p_package_id uuid,p_name text,p_coin_amount bigint,p_price_amount numeric,
 p_currency_code text,p_bonus_coins bigint,p_active boolean,p_display_order integer
) returns uuid language plpgsql security definer set search_path = '' set row_security = off as $$
declare v_id uuid:=coalesce(p_package_id,gen_random_uuid());
begin
 perform public.require_tikora_admin();
 if nullif(trim(p_name),'') is null or p_coin_amount not between 1 and 100000000 or p_price_amount<=0 or p_price_amount>1000000 or p_bonus_coins<0 or p_currency_code !~ '^[A-Z]{3}$' then raise exception 'Invalid Promotion Coin package'; end if;
 insert into public.promote_coin_packages(id,name,coin_amount,price_amount,currency_code,bonus_coins,active,display_order)
 values(v_id,trim(p_name),p_coin_amount,p_price_amount,p_currency_code,p_bonus_coins,p_active,p_display_order)
 on conflict(id) do update set name=excluded.name,coin_amount=excluded.coin_amount,price_amount=excluded.price_amount,currency_code=excluded.currency_code,bonus_coins=excluded.bonus_coins,active=excluded.active,display_order=excluded.display_order,updated_at=now();
 insert into public.tikora_admin_audit_log(actor_user_id,action,target_record_id,details)
 values(auth.uid(),'promote_coin_package_saved',v_id,jsonb_build_object('active',p_active,'coins',p_coin_amount,'currency',p_currency_code));
 return v_id;
end; $$;
revoke all on function public.admin_promote_save_package(uuid,text,bigint,numeric,text,bigint,boolean,integer) from public,anon;
grant execute on function public.admin_promote_save_package(uuid,text,bigint,numeric,text,bigint,boolean,integer) to authenticated;

commit;
