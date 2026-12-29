-- Correct Promote coin-bucket accounting and safely attribute optional signup referrals.
begin;

-- Migration 240 defined the initial leaderboard shape; drop it before changing OUT parameters.
drop function if exists public.promote_referral_leaderboard(text);

create or replace function public.promote_start_campaign(
  p_platform text, p_target_username text, p_target_url text, p_objective text,
  p_budget_coins bigint, p_duration_days integer, p_audience jsonb default '{}'::jsonb,
  p_disclosure text default null
) returns uuid language plpgsql security definer set search_path = public, auth, pg_temp as $$
declare
  v_user uuid := auth.uid(); v_campaign uuid := gen_random_uuid();
  v_purchased bigint; v_earned bigint; v_bonus bigint; v_remaining bigint;
begin
  if v_user is null then raise exception 'Authentication required'; end if;
  if p_platform not in ('tikora','tiktok','youtube','instagram','facebook','other') then raise exception 'Unsupported platform'; end if;
  if p_objective not in ('reach','video_views','profile_visits','website_clicks','leads','tikora_discovery') then raise exception 'Unsupported objective'; end if;
  if p_target_url !~ '^https?://' or length(p_target_url) > 2048 then raise exception 'Enter a valid public target URL'; end if;
  if p_budget_coins < 1 or p_budget_coins > 10000000 or p_duration_days not between 1 and 90 then raise exception 'Invalid budget or duration'; end if;
  insert into public.promote_coin_wallets(user_id) values(v_user) on conflict do nothing;
  select purchased_balance,earned_balance,bonus_balance into v_purchased,v_earned,v_bonus
    from public.promote_coin_wallets where user_id=v_user for update;
  if coalesce(v_purchased,0)+coalesce(v_earned,0)+coalesce(v_bonus,0)<p_budget_coins then raise exception 'Insufficient Promotion Coins'; end if;
  v_remaining:=p_budget_coins;
  if v_purchased>0 then
    update public.promote_coin_wallets set purchased_balance=purchased_balance-least(v_purchased,v_remaining) where user_id=v_user;
    insert into public.promote_coin_ledger(user_id,entry_type,bucket,amount,reference_type,reference_id,idempotency_key,description)
      select v_user,'campaign_debit','purchased',-least(v_purchased,v_remaining),'campaign',v_campaign,'campaign:'||v_campaign::text||':purchased','Promotion campaign reservation'
      where least(v_purchased,v_remaining)>0;
    v_remaining:=v_remaining-least(v_purchased,v_remaining);
  end if;
  if v_remaining>0 and v_earned>0 then
    update public.promote_coin_wallets set earned_balance=earned_balance-least(v_earned,v_remaining) where user_id=v_user;
    insert into public.promote_coin_ledger(user_id,entry_type,bucket,amount,reference_type,reference_id,idempotency_key,description)
      values(v_user,'campaign_debit','earned',-least(v_earned,v_remaining),'campaign',v_campaign,'campaign:'||v_campaign::text||':earned','Promotion campaign reservation');
    v_remaining:=v_remaining-least(v_earned,v_remaining);
  end if;
  if v_remaining>0 then
    update public.promote_coin_wallets set bonus_balance=bonus_balance-v_remaining,updated_at=now() where user_id=v_user;
    insert into public.promote_coin_ledger(user_id,entry_type,bucket,amount,reference_type,reference_id,idempotency_key,description)
      values(v_user,'campaign_debit','bonus',-v_remaining,'campaign',v_campaign,'campaign:'||v_campaign::text||':bonus','Promotion campaign reservation');
  else
    update public.promote_coin_wallets set updated_at=now() where user_id=v_user;
  end if;
  insert into public.promote_campaigns(id,user_id,platform,target_username,target_url,objective,audience,budget_coins,duration_days,disclosure)
    values(v_campaign,v_user,p_platform,nullif(trim(p_target_username),''),p_target_url,p_objective,coalesce(p_audience,'{}'::jsonb),p_budget_coins,p_duration_days,p_disclosure);
  return v_campaign;
end; $$;
revoke all on function public.promote_start_campaign(text,text,text,text,bigint,integer,jsonb,text) from public, anon;
grant execute on function public.promote_start_campaign(text,text,text,text,bigint,integer,jsonb,text) to authenticated;

create or replace function public.promote_referral_leaderboard(p_period text default 'all_time')
returns table(rank bigint, username text, display_name text, qualified_referrals bigint)
language sql stable security definer set search_path = public, auth, pg_temp as $$
 select row_number() over(order by count(*) desc, p.username)::bigint,
        p.username, p.display_name, count(*)::bigint
 from public.promote_referrals r
 join public.profiles p on p.id=r.referrer_user_id
 where r.status='qualified'
 and (p_period='all_time' or (p_period='day' and r.qualified_at>=date_trunc('day',now())) or
      (p_period='week' and r.qualified_at>=date_trunc('week',now())) or
      (p_period='month' and r.qualified_at>=date_trunc('month',now())))
 group by p.username,p.display_name order by count(*) desc,p.username limit 100;
$$;
revoke all on function public.promote_referral_leaderboard(text) from public, anon;
grant execute on function public.promote_referral_leaderboard(text) to authenticated;

create or replace function public.promote_attribute_signup_referral()
returns trigger language plpgsql security definer set search_path = public, auth, pg_temp as $$
declare v_code text; v_referrer uuid;
begin
  v_code:=upper(trim(coalesce(new.raw_user_meta_data->>'promote_referral_code','')));
  if v_code='' or v_code !~ '^[A-Z0-9]{6,16}$' then return new; end if;
  select user_id into v_referrer from public.promote_referral_codes where code=v_code;
  if v_referrer is null or v_referrer=new.id then return new; end if;
  insert into public.promote_referrals(referrer_user_id,referred_user_id,referral_code)
    values(v_referrer,new.id,v_code) on conflict (referred_user_id) do nothing;
  return new;
end; $$;
drop trigger if exists promote_attribute_signup_referral on auth.users;
create trigger promote_attribute_signup_referral after insert on auth.users
for each row execute function public.promote_attribute_signup_referral();
revoke all on function public.promote_attribute_signup_referral() from public, anon, authenticated;

commit;
