-- TIKORA PROMOTE foundation: isolated advertising-credit ledger, campaigns, tasks and referrals.
-- Does not debit or alter the existing LIVE gift-coin wallet.
begin;

create table if not exists public.promote_coin_wallets (
  user_id uuid primary key references auth.users(id) on delete cascade,
  purchased_balance bigint not null default 0 check (purchased_balance >= 0),
  earned_balance bigint not null default 0 check (earned_balance >= 0),
  bonus_balance bigint not null default 0 check (bonus_balance >= 0),
  updated_at timestamptz not null default now()
);

create table if not exists public.promote_coin_ledger (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  entry_type text not null check (entry_type in ('purchase','task_reward','referral_reward','campaign_debit','refund','admin_adjustment','coupon')),
  bucket text not null check (bucket in ('purchased','earned','bonus')),
  amount bigint not null check (amount <> 0),
  reference_type text,
  reference_id uuid,
  idempotency_key text not null,
  description text not null default '',
  created_at timestamptz not null default now(),
  unique(user_id, idempotency_key)
);
create index if not exists promote_coin_ledger_user_created_idx on public.promote_coin_ledger(user_id, created_at desc);

create table if not exists public.promote_coin_packages (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  coin_amount bigint not null check (coin_amount > 0),
  price_amount numeric(12,2) not null check (price_amount > 0),
  currency_code text not null default 'USD' check (currency_code ~ '^[A-Z]{3}$'),
  bonus_coins bigint not null default 0 check (bonus_coins >= 0),
  active boolean not null default false,
  display_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.promote_campaigns (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  platform text not null check (platform in ('tikora','tiktok','youtube','instagram','facebook','other')),
  target_username text,
  target_url text not null,
  objective text not null check (objective in ('reach','video_views','profile_visits','website_clicks','leads','tikora_discovery')),
  audience jsonb not null default '{}'::jsonb,
  budget_coins bigint not null check (budget_coins > 0),
  duration_days integer not null check (duration_days between 1 and 90),
  status text not null default 'pending_review' check (status in ('draft','pending_review','approved','scheduled','active','paused','completed','rejected','cancelled','refunded')),
  provider text not null default 'manual_review',
  provider_campaign_id text,
  delivered_metrics jsonb not null default '{}'::jsonb,
  disclosure text,
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists promote_campaigns_user_created_idx on public.promote_campaigns(user_id, created_at desc);
create index if not exists promote_campaigns_status_created_idx on public.promote_campaigns(status, created_at desc);

create table if not exists public.promote_tasks (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null default '',
  task_type text not null check (task_type in ('follow_tikora','view_tikora_content','community_join','creator_feedback','survey','referral')),
  target_url text,
  reward_coins bigint not null check (reward_coins > 0),
  max_claims integer check (max_claims is null or max_claims > 0),
  starts_at timestamptz not null default now(),
  ends_at timestamptz,
  active boolean not null default false,
  verification_method text not null default 'manual_review' check (verification_method in ('server_event','manual_review')),
  created_at timestamptz not null default now(),
  check (ends_at is null or ends_at > starts_at)
);

create table if not exists public.promote_task_claims (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.promote_tasks(id) on delete restrict,
  user_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'started' check (status in ('started','submitted','approved','rejected','expired')),
  proof_url text,
  review_reason text,
  reward_ledger_id uuid references public.promote_coin_ledger(id),
  started_at timestamptz not null default now(),
  submitted_at timestamptz,
  reviewed_at timestamptz,
  unique(task_id,user_id)
);
create index if not exists promote_task_claims_user_idx on public.promote_task_claims(user_id, started_at desc);

create table if not exists public.promote_referral_codes (
  user_id uuid primary key references auth.users(id) on delete cascade,
  code text not null unique check (code ~ '^[A-Z0-9]{6,16}$'),
  created_at timestamptz not null default now()
);
create table if not exists public.promote_referrals (
  id uuid primary key default gen_random_uuid(),
  referrer_user_id uuid not null references auth.users(id) on delete cascade,
  referred_user_id uuid not null unique references auth.users(id) on delete cascade,
  referral_code text not null references public.promote_referral_codes(code),
  status text not null default 'registered' check (status in ('registered','verified','qualified','rejected')),
  qualified_at timestamptz,
  created_at timestamptz not null default now(),
  check (referrer_user_id <> referred_user_id)
);
create index if not exists promote_referrals_referrer_qualified_idx on public.promote_referrals(referrer_user_id, status, qualified_at desc);

create table if not exists public.promote_coupons (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  bonus_coins bigint not null check (bonus_coins > 0),
  active boolean not null default false,
  starts_at timestamptz not null default now(),
  ends_at timestamptz,
  max_redemptions integer check (max_redemptions is null or max_redemptions > 0),
  created_at timestamptz not null default now()
);
create table if not exists public.promote_coupon_redemptions (
  id uuid primary key default gen_random_uuid(),
  coupon_id uuid not null references public.promote_coupons(id),
  user_id uuid not null references auth.users(id) on delete cascade,
  ledger_id uuid references public.promote_coin_ledger(id),
  redeemed_at timestamptz not null default now(),
  unique(coupon_id,user_id)
);

alter table public.promote_coin_wallets enable row level security;
alter table public.promote_coin_ledger enable row level security;
alter table public.promote_coin_packages enable row level security;
alter table public.promote_campaigns enable row level security;
alter table public.promote_tasks enable row level security;
alter table public.promote_task_claims enable row level security;
alter table public.promote_referral_codes enable row level security;
alter table public.promote_referrals enable row level security;
alter table public.promote_coupons enable row level security;
alter table public.promote_coupon_redemptions enable row level security;

drop policy if exists promote_wallet_read_own on public.promote_coin_wallets;
create policy promote_wallet_read_own on public.promote_coin_wallets for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists promote_ledger_read_own on public.promote_coin_ledger;
create policy promote_ledger_read_own on public.promote_coin_ledger for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists promote_packages_read_active on public.promote_coin_packages;
create policy promote_packages_read_active on public.promote_coin_packages for select to authenticated using (active = true);
drop policy if exists promote_campaigns_read_own on public.promote_campaigns;
create policy promote_campaigns_read_own on public.promote_campaigns for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists promote_tasks_read_active on public.promote_tasks;
create policy promote_tasks_read_active on public.promote_tasks for select to authenticated using (active = true and starts_at <= now() and (ends_at is null or ends_at > now()));
drop policy if exists promote_claims_read_own on public.promote_task_claims;
create policy promote_claims_read_own on public.promote_task_claims for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists promote_referral_code_read_own on public.promote_referral_codes;
create policy promote_referral_code_read_own on public.promote_referral_codes for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists promote_referrals_read_own on public.promote_referrals;
create policy promote_referrals_read_own on public.promote_referrals for select to authenticated using (referrer_user_id = (select auth.uid()) or referred_user_id = (select auth.uid()));
drop policy if exists promote_coupons_no_client_read on public.promote_coupons;
create policy promote_coupons_no_client_read on public.promote_coupons for select to authenticated using (false);
drop policy if exists promote_coupon_redemptions_read_own on public.promote_coupon_redemptions;
create policy promote_coupon_redemptions_read_own on public.promote_coupon_redemptions for select to authenticated using (user_id = (select auth.uid()));

revoke all on public.promote_coin_wallets, public.promote_coin_ledger, public.promote_coin_packages, public.promote_campaigns, public.promote_tasks, public.promote_task_claims, public.promote_referral_codes, public.promote_referrals, public.promote_coupons, public.promote_coupon_redemptions from anon, authenticated;
grant select on public.promote_coin_wallets, public.promote_coin_ledger, public.promote_campaigns, public.promote_task_claims, public.promote_referral_codes, public.promote_referrals, public.promote_coupon_redemptions to authenticated;
grant select on public.promote_coin_packages, public.promote_tasks to authenticated;

create or replace function public.promote_start_campaign(
  p_platform text, p_target_username text, p_target_url text, p_objective text,
  p_budget_coins bigint, p_duration_days integer, p_audience jsonb default '{}'::jsonb,
  p_disclosure text default null
) returns uuid language plpgsql security definer set search_path = public, auth, pg_temp as $$
declare v_user uuid := auth.uid(); v_campaign uuid := gen_random_uuid(); v_total bigint;
begin
  if v_user is null then raise exception 'Authentication required'; end if;
  if p_platform not in ('tikora','tiktok','youtube','instagram','facebook','other') then raise exception 'Unsupported platform'; end if;
  if p_objective not in ('reach','video_views','profile_visits','website_clicks','leads','tikora_discovery') then raise exception 'Unsupported objective'; end if;
  if p_target_url !~ '^https?://' or length(p_target_url) > 2048 then raise exception 'Enter a valid public target URL'; end if;
  if p_budget_coins < 1 or p_budget_coins > 10000000 or p_duration_days not between 1 and 90 then raise exception 'Invalid budget or duration'; end if;
  insert into public.promote_coin_wallets(user_id) values(v_user) on conflict do nothing;
  select purchased_balance + earned_balance + bonus_balance into v_total from public.promote_coin_wallets where user_id=v_user for update;
  if coalesce(v_total,0) < p_budget_coins then raise exception 'Insufficient Promotion Coins'; end if;
  update public.promote_coin_wallets
    set purchased_balance = purchased_balance - least(purchased_balance,p_budget_coins),
        earned_balance = earned_balance - least(earned_balance,greatest(0,p_budget_coins-purchased_balance)),
        bonus_balance = bonus_balance - greatest(0,p_budget_coins-purchased_balance-earned_balance),
        updated_at=now() where user_id=v_user;
  insert into public.promote_campaigns(id,user_id,platform,target_username,target_url,objective,audience,budget_coins,duration_days,disclosure)
    values(v_campaign,v_user,p_platform,nullif(trim(p_target_username),''),p_target_url,p_objective,coalesce(p_audience,'{}'::jsonb),p_budget_coins,p_duration_days,p_disclosure);
  insert into public.promote_coin_ledger(user_id,entry_type,bucket,amount,reference_type,reference_id,idempotency_key,description)
    values(v_user,'campaign_debit','purchased',-p_budget_coins,'campaign',v_campaign,'campaign:'||v_campaign::text,'Promotion campaign reservation');
  return v_campaign;
end; $$;
revoke all on function public.promote_start_campaign(text,text,text,text,bigint,integer,jsonb,text) from public, anon;
grant execute on function public.promote_start_campaign(text,text,text,text,bigint,integer,jsonb,text) to authenticated;

create or replace function public.promote_claim_task(p_task_id uuid) returns uuid
language plpgsql security definer set search_path = public, auth, pg_temp as $$
declare v_user uuid := auth.uid(); v_claim uuid;
begin
 if v_user is null then raise exception 'Authentication required'; end if;
 perform 1 from public.promote_tasks where id=p_task_id and active and starts_at<=now() and (ends_at is null or ends_at>now()) for update;
 if not found then raise exception 'Task is unavailable'; end if;
 insert into public.promote_task_claims(task_id,user_id) values(p_task_id,v_user) returning id into v_claim;
 return v_claim;
exception when unique_violation then raise exception 'You have already claimed this task';
end; $$;
revoke all on function public.promote_claim_task(uuid) from public, anon;
grant execute on function public.promote_claim_task(uuid) to authenticated;

create or replace function public.promote_submit_task(p_claim_id uuid,p_proof_url text default null)
returns boolean language plpgsql security definer set search_path = public, auth, pg_temp as $$
begin
 update public.promote_task_claims set status='submitted',proof_url=nullif(trim(p_proof_url),''),submitted_at=now()
 where id=p_claim_id and user_id=auth.uid() and status='started';
 if not found then raise exception 'Task claim not found or already submitted'; end if;
 return true;
end; $$;
revoke all on function public.promote_submit_task(uuid,text) from public, anon;
grant execute on function public.promote_submit_task(uuid,text) to authenticated;

create or replace function public.promote_set_referral_code(p_code text) returns boolean
language plpgsql security definer set search_path = public, auth, pg_temp as $$
declare v_referrer uuid; v_user uuid := auth.uid();
begin
 if v_user is null then raise exception 'Authentication required'; end if;
 if upper(trim(p_code)) !~ '^[A-Z0-9]{6,16}$' then raise exception 'Invalid referral code'; end if;
 select user_id into v_referrer from public.promote_referral_codes where code=upper(trim(p_code));
 if v_referrer is null or v_referrer=v_user then raise exception 'Referral code is invalid'; end if;
 insert into public.promote_referrals(referrer_user_id,referred_user_id,referral_code)
 values(v_referrer,v_user,upper(trim(p_code)));
 return true;
exception when unique_violation then raise exception 'A referral has already been attributed to this account';
end; $$;
revoke all on function public.promote_set_referral_code(text) from public, anon;
grant execute on function public.promote_set_referral_code(text) to authenticated;

create or replace function public.promote_ensure_referral_code() returns text
language plpgsql security definer set search_path = public, auth, pg_temp as $$
declare v_user uuid := auth.uid(); v_code text;
begin
 if v_user is null then raise exception 'Authentication required'; end if;
 select code into v_code from public.promote_referral_codes where user_id=v_user;
 if v_code is not null then return v_code; end if;
 loop
   v_code := upper(substr(encode(gen_random_bytes(8),'hex'),1,10));
   begin
     insert into public.promote_referral_codes(user_id,code) values(v_user,v_code);
     return v_code;
   exception when unique_violation then
     if exists(select 1 from public.promote_referral_codes where user_id=v_user) then
       select code into v_code from public.promote_referral_codes where user_id=v_user;
       return v_code;
     end if;
   end;
 end loop;
end; $$;
revoke all on function public.promote_ensure_referral_code() from public, anon;
grant execute on function public.promote_ensure_referral_code() to authenticated;

create or replace function public.promote_referral_leaderboard(p_period text default 'all_time')
returns table(rank bigint, user_id uuid, qualified_referrals bigint)
language sql stable security definer set search_path = public, auth, pg_temp as $$
 select row_number() over(order by count(*) desc, r.referrer_user_id)::bigint,
        r.referrer_user_id, count(*)::bigint
 from public.promote_referrals r
 where r.status='qualified'
 and (p_period='all_time' or (p_period='day' and r.qualified_at>=date_trunc('day',now())) or
      (p_period='week' and r.qualified_at>=date_trunc('week',now())) or
      (p_period='month' and r.qualified_at>=date_trunc('month',now())))
 group by r.referrer_user_id order by count(*) desc limit 100;
$$;
revoke all on function public.promote_referral_leaderboard(text) from public, anon;
grant execute on function public.promote_referral_leaderboard(text) to authenticated;

commit;
