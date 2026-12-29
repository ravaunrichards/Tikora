-- Promote task capacity, referral reward settings, referral review and coupon redemption.
begin;

create table if not exists public.promote_program_settings (
 id boolean primary key default true check(id),
 referral_reward_coins bigint not null default 0 check(referral_reward_coins>=0),
 referral_qualification_rule text not null default 'admin_review',
 updated_at timestamptz not null default now(),
 updated_by uuid references auth.users(id)
);
insert into public.promote_program_settings(id) values(true) on conflict(id) do nothing;
alter table public.promote_program_settings enable row level security;
revoke all on public.promote_program_settings from anon,authenticated;

create or replace function public.promote_claim_task(p_task_id uuid) returns uuid
language plpgsql security definer set search_path = public, auth, pg_temp as $$
declare v_user uuid:=auth.uid(); v_claim uuid; v_max integer; v_claimed bigint;
begin
 if v_user is null then raise exception 'Authentication required'; end if;
 select max_claims into v_max from public.promote_tasks
 where id=p_task_id and active and starts_at<=now() and (ends_at is null or ends_at>now()) for update;
 if not found then raise exception 'Task is unavailable'; end if;
 if v_max is not null then
   select count(*) into v_claimed from public.promote_task_claims where task_id=p_task_id;
   if v_claimed>=v_max then raise exception 'Task capacity has been reached'; end if;
 end if;
 insert into public.promote_task_claims(task_id,user_id) values(p_task_id,v_user) returning id into v_claim;
 return v_claim;
exception when unique_violation then raise exception 'You have already claimed this task';
end; $$;
revoke all on function public.promote_claim_task(uuid) from public,anon;
grant execute on function public.promote_claim_task(uuid) to authenticated;

create or replace function public.admin_promote_set_referral_reward(p_reward_coins bigint)
returns boolean language plpgsql security definer set search_path = '' set row_security = off as $$
begin
 perform public.require_tikora_admin();
 if p_reward_coins not between 0 and 1000000 then raise exception 'Referral reward must be between 0 and 1,000,000 coins'; end if;
 update public.promote_program_settings set referral_reward_coins=p_reward_coins,updated_by=auth.uid(),updated_at=now() where id=true;
 insert into public.tikora_admin_audit_log(actor_user_id,action,details)
 values(auth.uid(),'promote_referral_reward_updated',jsonb_build_object('reward_coins',p_reward_coins));
 return true;
end; $$;
revoke all on function public.admin_promote_set_referral_reward(bigint) from public,anon;
grant execute on function public.admin_promote_set_referral_reward(bigint) to authenticated;

create or replace function public.admin_promote_review_referral(p_referral_id uuid,p_qualify boolean,p_reason text default null)
returns boolean language plpgsql security definer set search_path = '' set row_security = off as $$
declare v_ref public.promote_referrals%rowtype; v_reward bigint;
begin
 perform public.require_tikora_admin();
 select * into v_ref from public.promote_referrals where id=p_referral_id for update;
 if not found or v_ref.status in ('qualified','rejected') then raise exception 'Referral is not reviewable'; end if;
 if p_qualify then
   select referral_reward_coins into v_reward from public.promote_program_settings where id=true;
   if coalesce(v_reward,0)<=0 then raise exception 'Referral reward has not been configured'; end if;
   insert into public.promote_coin_wallets(user_id) values(v_ref.referrer_user_id) on conflict do nothing;
   update public.promote_coin_wallets set earned_balance=earned_balance+v_reward,updated_at=now() where user_id=v_ref.referrer_user_id;
   insert into public.promote_coin_ledger(user_id,entry_type,bucket,amount,reference_type,reference_id,idempotency_key,description)
   values(v_ref.referrer_user_id,'referral_reward','earned',v_reward,'referral',v_ref.id,'referral:'||v_ref.id::text,'Qualified referral reward')
   on conflict(user_id,idempotency_key) do nothing;
   update public.promote_referrals set status='qualified',qualified_at=now() where id=p_referral_id;
 else
   update public.promote_referrals set status='rejected' where id=p_referral_id;
 end if;
 insert into public.tikora_admin_audit_log(actor_user_id,action,target_user_id,target_record_id,details)
 values(auth.uid(),case when p_qualify then 'promote_referral_qualified' else 'promote_referral_rejected' end,v_ref.referrer_user_id,p_referral_id,jsonb_build_object('reason',p_reason));
 return true;
end; $$;
revoke all on function public.admin_promote_review_referral(uuid,boolean,text) from public,anon;
grant execute on function public.admin_promote_review_referral(uuid,boolean,text) to authenticated;

create or replace function public.promote_redeem_coupon(p_code text)
returns bigint language plpgsql security definer set search_path = public, auth, pg_temp as $$
declare v_user uuid:=auth.uid(); v_coupon public.promote_coupons%rowtype; v_count bigint; v_ledger uuid:=gen_random_uuid();
begin
 if v_user is null then raise exception 'Authentication required'; end if;
 select * into v_coupon from public.promote_coupons
 where code=upper(trim(p_code)) and active and starts_at<=now() and (ends_at is null or ends_at>now())
 for update;
 if not found then raise exception 'Coupon is invalid or expired'; end if;
 if v_coupon.max_redemptions is not null then
   select count(*) into v_count from public.promote_coupon_redemptions where coupon_id=v_coupon.id;
   if v_count>=v_coupon.max_redemptions then raise exception 'Coupon redemption limit reached'; end if;
 end if;
 insert into public.promote_coin_wallets(user_id) values(v_user) on conflict do nothing;
 insert into public.promote_coupon_redemptions(coupon_id,user_id) values(v_coupon.id,v_user);
 update public.promote_coin_wallets set bonus_balance=bonus_balance+v_coupon.bonus_coins,updated_at=now() where user_id=v_user;
 insert into public.promote_coin_ledger(id,user_id,entry_type,bucket,amount,reference_type,reference_id,idempotency_key,description)
 values(v_ledger,v_user,'coupon','bonus',v_coupon.bonus_coins,'coupon',v_coupon.id,'coupon:'||v_coupon.id::text||':'||v_user::text,'Redeemed Promote coupon');
 update public.promote_coupon_redemptions set ledger_id=v_ledger where coupon_id=v_coupon.id and user_id=v_user;
 return v_coupon.bonus_coins;
exception when unique_violation then raise exception 'This coupon has already been redeemed by your account';
end; $$;
revoke all on function public.promote_redeem_coupon(text) from public,anon;
grant execute on function public.promote_redeem_coupon(text) to authenticated;

do $$
begin
 if exists(select 1 from pg_publication where pubname='supabase_realtime') then
   begin alter publication supabase_realtime add table public.promote_campaigns; exception when duplicate_object then null; end;
   begin alter publication supabase_realtime add table public.promote_coin_wallets; exception when duplicate_object then null; end;
   begin alter publication supabase_realtime add table public.promote_coin_ledger; exception when duplicate_object then null; end;
   begin alter publication supabase_realtime add table public.promote_task_claims; exception when duplicate_object then null; end;
   begin alter publication supabase_realtime add table public.promote_referrals; exception when duplicate_object then null; end;
 end if;
end $$;

commit;
