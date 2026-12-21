-- Phase 10: Creator Studio analytics, monetisation applications, cash ledger and payout requests.
-- Cash earnings are recorded only by trusted server-side integrations after provider verification.
begin;

create table if not exists public.creator_studio_policy (
  id boolean primary key default true check (id),
  minimum_followers bigint not null default 1000 check (minimum_followers >= 0),
  minimum_published_posts bigint not null default 10 check (minimum_published_posts >= 0),
  minimum_views_30d bigint not null default 10000 check (minimum_views_30d >= 0),
  minimum_account_age_days integer not null default 30 check (minimum_account_age_days >= 0),
  minimum_payout_minor bigint not null default 1000 check (minimum_payout_minor > 0),
  currency_code text not null default 'USD' check (currency_code ~ '^[A-Z]{3}$'),
  updated_at timestamptz not null default now()
);
insert into public.creator_studio_policy(id) values (true) on conflict (id) do nothing;
alter table public.creator_studio_policy enable row level security;
revoke all on public.creator_studio_policy from anon, authenticated;
grant select, insert, update on public.creator_studio_policy to service_role;

create table if not exists public.creator_monetization_profiles (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  status text not null default 'not_applied'
    check (status in ('not_applied','pending','approved','rejected','suspended')),
  compliance_status text not null default 'pending'
    check (compliance_status in ('pending','cleared','flagged')),
  application_note text,
  applied_at timestamptz,
  reviewed_at timestamptz,
  reviewed_by uuid references public.profiles(id) on delete set null,
  review_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.creator_monetization_profiles enable row level security;
drop policy if exists "creators read own monetization profile" on public.creator_monetization_profiles;
create policy "creators read own monetization profile"
  on public.creator_monetization_profiles for select to authenticated
  using (user_id = (select auth.uid()));
drop policy if exists "admins read creator monetization profiles" on public.creator_monetization_profiles;
create policy "admins read creator monetization profiles"
  on public.creator_monetization_profiles for select to authenticated
  using (public.is_tikora_admin());
revoke insert, update, delete on public.creator_monetization_profiles from anon, authenticated;
grant select on public.creator_monetization_profiles to authenticated;
grant select, insert, update on public.creator_monetization_profiles to service_role;

create table if not exists public.creator_cash_ledger (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references public.profiles(id) on delete cascade,
  source_type text not null check (source_type in ('gift_settlement','subscription','fan_club','brand_partnership','ad_revenue','adjustment')),
  source_reference text not null,
  provider text not null,
  provider_transaction_id text,
  idempotency_key text not null unique,
  currency_code text not null check (currency_code ~ '^[A-Z]{3}$'),
  gross_amount_minor bigint not null check (gross_amount_minor >= 0),
  platform_fee_minor bigint not null check (platform_fee_minor >= 0 and platform_fee_minor <= gross_amount_minor),
  net_amount_minor bigint not null check (net_amount_minor = gross_amount_minor - platform_fee_minor and net_amount_minor >= 0),
  status text not null default 'pending' check (status in ('pending','available','reversed')),
  verified_at timestamptz not null,
  available_at timestamptz,
  created_at timestamptz not null default now(),
  unique(provider, provider_transaction_id)
);
create index if not exists creator_cash_ledger_owner_status_idx
  on public.creator_cash_ledger(creator_id, currency_code, status, created_at);
alter table public.creator_cash_ledger enable row level security;
drop policy if exists "creators read own cash ledger" on public.creator_cash_ledger;
create policy "creators read own cash ledger"
  on public.creator_cash_ledger for select to authenticated
  using (creator_id = (select auth.uid()) or public.is_tikora_admin());
revoke insert, update, delete on public.creator_cash_ledger from anon, authenticated;
grant select on public.creator_cash_ledger to authenticated;
grant select, insert, update on public.creator_cash_ledger to service_role;

create table if not exists public.creator_payout_requests (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references public.profiles(id) on delete cascade,
  currency_code text not null check (currency_code ~ '^[A-Z]{3}$'),
  amount_minor bigint not null check (amount_minor > 0),
  status text not null default 'requested'
    check (status in ('requested','approved','rejected','processing','paid','failed','cancelled')),
  idempotency_key uuid not null,
  payout_provider text,
  provider_payout_id text,
  destination_hint text,
  creator_note text,
  admin_note text,
  requested_at timestamptz not null default now(),
  reviewed_at timestamptz,
  processed_at timestamptz,
  updated_at timestamptz not null default now(),
  unique(creator_id, idempotency_key),
  unique(payout_provider, provider_payout_id)
);
create index if not exists creator_payout_requests_owner_idx
  on public.creator_payout_requests(creator_id, requested_at desc);
alter table public.creator_payout_requests enable row level security;
drop policy if exists "creators read own payout requests" on public.creator_payout_requests;
create policy "creators read own payout requests"
  on public.creator_payout_requests for select to authenticated
  using (creator_id = (select auth.uid()) or public.is_tikora_admin());
revoke insert, update, delete on public.creator_payout_requests from anon, authenticated;
grant select on public.creator_payout_requests to authenticated;
grant select, insert, update on public.creator_payout_requests to service_role;

create table if not exists public.creator_payout_allocations (
  id uuid primary key default gen_random_uuid(),
  payout_request_id uuid not null references public.creator_payout_requests(id) on delete cascade,
  cash_ledger_id uuid not null references public.creator_cash_ledger(id) on delete restrict,
  amount_minor bigint not null check (amount_minor > 0),
  created_at timestamptz not null default now(),
  unique(payout_request_id, cash_ledger_id)
);
alter table public.creator_payout_allocations enable row level security;
revoke all on public.creator_payout_allocations from anon, authenticated;
grant select, insert, update, delete on public.creator_payout_allocations to service_role;

create or replace function public.get_tikora_creator_studio_overview()
returns jsonb
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_user uuid := auth.uid();
  v_policy public.creator_studio_policy%rowtype;
  v_status text := 'not_applied';
  v_followers bigint := 0;
  v_followers_30d bigint := 0;
  v_posts bigint := 0;
  v_views bigint := 0;
  v_likes bigint := 0;
  v_comments bigint := 0;
  v_reposts bigint := 0;
  v_likes_30d bigint := 0;
  v_comments_30d bigint := 0;
  v_reposts_30d bigint := 0;
  v_scheduled bigint := 0;
  v_live_sessions bigint := 0;
  v_live_minutes numeric := 0;
  v_live_viewers bigint := 0;
  v_live_watch_seconds bigint := 0;
  v_gift_coins bigint := 0;
  v_gift_count bigint := 0;
  v_video_gift_coins bigint := 0;
  v_video_gift_count bigint := 0;
  v_fan_members bigint := 0;
  v_cash_available bigint := 0;
  v_cash_pending bigint := 0;
  v_cash_paid bigint := 0;
  v_created_at timestamptz;
  v_top_posts jsonb := '[]'::jsonb;
  v_breakdown jsonb := '[]'::jsonb;
  v_profile public.creator_monetization_profiles%rowtype;
  v_age_days integer := 0;
begin
  if v_user is null then raise exception 'Authentication required'; end if;
  select * into v_policy from public.creator_studio_policy where id = true;
  if not found then raise exception 'Creator Studio policy is not configured'; end if;

  select created_at into v_created_at from public.profiles where id = v_user;
  if v_created_at is null then raise exception 'Creator profile was not found'; end if;
  v_age_days := greatest(0, floor(extract(epoch from (now() - v_created_at)) / 86400)::integer);

  select count(*), count(*) filter (where created_at >= now() - interval '30 days')
    into v_followers, v_followers_30d from public.follows where followed_id = v_user;
  select count(*) filter (where status = 'published'),
         count(*) filter (where status = 'scheduled')
    into v_posts, v_scheduled
  from public.posts where author_id = v_user;

  select coalesce(sum(v.view_count),0) into v_views
  from public.post_view_events v
  join public.posts p on p.id = v.post_id
  where p.author_id = v_user and v.view_date >= current_date - 29;

  select count(*), count(*) filter (where l.created_at >= now() - interval '30 days')
    into v_likes, v_likes_30d from public.post_likes l join public.posts p on p.id = l.post_id where p.author_id = v_user;
  select count(*), count(*) filter (where c.created_at >= now() - interval '30 days')
    into v_comments, v_comments_30d from public.comments c join public.posts p on p.id = c.post_id where p.author_id = v_user;
  select count(*), count(*) filter (where r.created_at >= now() - interval '30 days')
    into v_reposts, v_reposts_30d from public.post_reposts r join public.posts p on p.id = r.post_id where p.author_id = v_user;

  select count(*),
         coalesce(sum(greatest(0, extract(epoch from (coalesce(ended_at, now()) - started_at)) / 60)),0)
    into v_live_sessions, v_live_minutes
  from public.live_rooms
  where host_id = v_user and started_at is not null and started_at >= now() - interval '30 days';

  select count(distinct a.user_id), coalesce(sum(a.watch_seconds),0)
    into v_live_viewers, v_live_watch_seconds
  from public.live_room_viewer_activity a
  join public.live_rooms r on r.id = a.room_id
  where r.host_id = v_user and a.joined_at >= now() - interval '30 days';

  select coalesce(sum(gross_gift_coins),0), count(*)
    into v_gift_coins, v_gift_count
  from public.creator_gift_earnings where creator_id = v_user;
  select coalesce(sum(coins_spent),0), count(*)
    into v_video_gift_coins, v_video_gift_count
  from public.video_gift_events where recipient_id = v_user;

  select count(distinct m.user_id) into v_fan_members
  from public.fan_club_memberships m
  join public.fan_clubs f on f.id = m.fan_club_id
  where f.creator_id = v_user;

  select coalesce(sum(greatest(l.net_amount_minor - coalesce(a.amount_minor,0),0)) filter (where l.status = 'available'),0),
         coalesce(sum(l.net_amount_minor) filter (where l.status = 'pending'),0)
    into v_cash_available, v_cash_pending
  from public.creator_cash_ledger l
  left join lateral (
    select sum(x.amount_minor) amount_minor
    from public.creator_payout_allocations x
    join public.creator_payout_requests p on p.id=x.payout_request_id
    where x.cash_ledger_id=l.id and p.status in ('requested','approved','processing','paid')
  ) a on true
  where l.creator_id = v_user and l.currency_code = v_policy.currency_code and l.status in ('available','pending');

  select coalesce(sum(p.amount_minor),0) into v_cash_paid
  from public.creator_payout_requests p
  where p.creator_id = v_user and p.currency_code = v_policy.currency_code and p.status = 'paid';

  select coalesce(jsonb_agg(jsonb_build_object(
    'source_type', source_type, 'currency_code', currency_code,
    'available_minor', available_minor, 'pending_minor', pending_minor
  ) order by source_type, currency_code),'[]'::jsonb)
  into v_breakdown
  from (
    select source_type, currency_code,
      coalesce(sum(net_amount_minor) filter (where status = 'available'),0) as available_minor,
      coalesce(sum(net_amount_minor) filter (where status = 'pending'),0) as pending_minor
    from public.creator_cash_ledger where creator_id = v_user
    group by source_type, currency_code
  ) revenue;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', id, 'caption', left(body,100), 'published_at', published_at,
    'views', views, 'likes', likes, 'comments', comments
  ) order by views desc, likes desc),'[]'::jsonb)
  into v_top_posts
  from (
    select p.id, p.body, p.published_at,
      coalesce((select sum(v.view_count) from public.post_view_events v where v.post_id=p.id),0) as views,
      (select count(*) from public.post_likes l where l.post_id=p.id) as likes,
      (select count(*) from public.comments c where c.post_id=p.id) as comments
    from public.posts p where p.author_id=v_user and p.status='published'
    order by p.published_at desc nulls last limit 50
  ) top_content;

  select * into v_profile from public.creator_monetization_profiles where user_id = v_user;
  if found then v_status := v_profile.status; end if;

  return jsonb_build_object(
    'currency_code', v_policy.currency_code,
    'metrics', jsonb_build_object(
      'followers', v_followers, 'followers_30d', v_followers_30d, 'published_posts', v_posts, 'scheduled_posts', v_scheduled,
      'views_30d', v_views, 'likes', v_likes, 'comments', v_comments, 'reposts', v_reposts,
      'engagement_rate', case when v_views > 0 then round(((v_likes_30d + v_comments_30d + v_reposts_30d)::numeric / v_views) * 100,2) else 0 end,
      'live_sessions_30d', v_live_sessions, 'live_minutes_30d', round(v_live_minutes,1),
      'live_unique_viewers_30d', v_live_viewers, 'live_watch_seconds_30d', v_live_watch_seconds,
      'live_gift_coins', v_gift_coins, 'live_gift_transactions', v_gift_count,
      'video_gift_coins', v_video_gift_coins, 'video_gift_transactions', v_video_gift_count,
      'fan_club_members', v_fan_members
    ),
    'earnings', jsonb_build_object(
      'currency_code', v_policy.currency_code, 'available_minor', v_cash_available,
      'pending_minor', v_cash_pending, 'paid_minor', v_cash_paid,
      'gift_coins_gross', v_gift_coins + v_video_gift_coins, 'revenue_breakdown', v_breakdown
    ),
    'monetization', jsonb_build_object(
      'status', v_status,
      'account_standing', case when public.is_tikora_account_active(v_user) then 'active' else 'restricted' end,
      'compliance_status', coalesce(v_profile.compliance_status,'pending'),
      'application_note', v_profile.application_note,
      'review_note', v_profile.review_note,
      'eligible', v_followers >= v_policy.minimum_followers
        and v_posts >= v_policy.minimum_published_posts
        and v_views >= v_policy.minimum_views_30d
        and v_age_days >= v_policy.minimum_account_age_days,
      'requirements', jsonb_build_object(
        'minimum_followers', v_policy.minimum_followers,
        'minimum_published_posts', v_policy.minimum_published_posts,
        'minimum_views_30d', v_policy.minimum_views_30d,
        'minimum_account_age_days', v_policy.minimum_account_age_days,
        'account_age_days', v_age_days
      )
    ),
    'top_posts', v_top_posts,
    'audience_demographics', jsonb_build_object(
      'status','not_collected',
      'message','Tikora does not currently collect verified age or regional audience demographics for Creator Studio reporting.'
    )
  );
end;
$$;
revoke all on function public.get_tikora_creator_studio_overview() from public, anon;
grant execute on function public.get_tikora_creator_studio_overview() to authenticated;

create or replace function public.apply_tikora_creator_monetization(p_note text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_user uuid := auth.uid();
  v_overview jsonb;
  v_eligible boolean;
  v_status text;
begin
  if v_user is null then raise exception 'Authentication required'; end if;
  if not public.is_tikora_account_active(v_user) then raise exception 'An active account is required'; end if;
  v_overview := public.get_tikora_creator_studio_overview();
  v_eligible := coalesce((v_overview #>> '{monetization,eligible}')::boolean,false);
  if not v_eligible then raise exception 'Your account has not yet met Tikora monetisation activity requirements'; end if;

  select status into v_status from public.creator_monetization_profiles where user_id = v_user for update;
  if v_status = 'approved' then raise exception 'Your creator monetisation account is already approved'; end if;
  if v_status = 'pending' then raise exception 'Your creator monetisation application is already under review'; end if;
  insert into public.creator_monetization_profiles(user_id,status,compliance_status,application_note,applied_at,updated_at)
  values (v_user,'pending','pending',left(coalesce(trim(p_note),''),1000),now(),now())
  on conflict (user_id) do update set
    status='pending', compliance_status='pending',
    application_note=left(coalesce(trim(excluded.application_note),''),1000),
    applied_at=now(), reviewed_at=null, reviewed_by=null, review_note=null, updated_at=now();
  return jsonb_build_object('status','pending','submitted',true);
end;
$$;
revoke all on function public.apply_tikora_creator_monetization(text) from public, anon;
grant execute on function public.apply_tikora_creator_monetization(text) to authenticated;

create or replace function public.record_tikora_creator_cash_earning(
  p_creator_id uuid, p_source_type text, p_source_reference text,
  p_provider text, p_provider_transaction_id text, p_idempotency_key text,
  p_currency_code text, p_gross_amount_minor bigint, p_platform_fee_minor bigint,
  p_status text default 'pending'
)
returns uuid
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare v_id uuid;
begin
  if auth.role() <> 'service_role' then raise exception 'Trusted payment service required'; end if;
  if p_creator_id is null or p_source_type is null or p_currency_code is null or p_status is null or p_source_type not in ('gift_settlement','subscription','fan_club','brand_partnership','ad_revenue','adjustment')
    or p_source_reference is null or length(trim(p_source_reference))=0
    or p_provider is null or length(trim(p_provider))=0
    or p_idempotency_key is null or length(trim(p_idempotency_key))<8
    or length(p_currency_code) <> 3 or p_currency_code <> upper(p_currency_code)
    or p_gross_amount_minor is null or p_gross_amount_minor < 0
    or p_platform_fee_minor is null or p_platform_fee_minor < 0 or p_platform_fee_minor > p_gross_amount_minor
    or p_status not in ('pending','available') then
    raise exception 'Invalid verified creator earning';
  end if;
  insert into public.creator_cash_ledger(
    creator_id,source_type,source_reference,provider,provider_transaction_id,idempotency_key,
    currency_code,gross_amount_minor,platform_fee_minor,net_amount_minor,status,verified_at,available_at
  ) values (
    p_creator_id,p_source_type,left(p_source_reference,200),left(p_provider,40),nullif(trim(p_provider_transaction_id),''),
    p_idempotency_key,p_currency_code,p_gross_amount_minor,p_platform_fee_minor,
    p_gross_amount_minor-p_platform_fee_minor,p_status,now(),case when p_status='available' then now() else null end
  )
  on conflict do nothing
  returning id into v_id;
  if v_id is null then
    select id into v_id
    from public.creator_cash_ledger
    where idempotency_key=p_idempotency_key
       or (nullif(trim(p_provider_transaction_id),'') is not null
           and provider=left(p_provider,40)
           and provider_transaction_id=nullif(trim(p_provider_transaction_id),''))
    order by created_at
    limit 1;
    if v_id is null then raise exception 'Duplicate creator earning could not be reconciled'; end if;
    if not exists (
      select 1 from public.creator_cash_ledger
      where id=v_id and creator_id=p_creator_id and source_type=p_source_type
        and source_reference=left(p_source_reference,200)
        and currency_code=p_currency_code and gross_amount_minor=p_gross_amount_minor
        and platform_fee_minor=p_platform_fee_minor
    ) then
      raise exception 'Earning idempotency or provider transaction was reused for different financial data';
    end if;
  end if;
  return v_id;
end;
$$;
revoke all on function public.record_tikora_creator_cash_earning(uuid,text,text,text,text,text,text,bigint,bigint,text) from public, anon, authenticated;
grant execute on function public.record_tikora_creator_cash_earning(uuid,text,text,text,text,text,text,bigint,bigint,text) to service_role;

create or replace function public.request_tikora_creator_payout(
  p_amount_minor bigint, p_currency_code text, p_idempotency_key uuid, p_creator_note text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_user uuid := auth.uid();
  v_status text;
  v_minimum bigint;
  v_available bigint := 0;
  v_remaining bigint;
  v_row record;
  v_allocate bigint;
  v_id uuid;
  v_existing public.creator_payout_requests%rowtype;
begin
  if v_user is null then raise exception 'Authentication required'; end if;
  if p_amount_minor is null or p_amount_minor <= 0 or p_idempotency_key is null then
    raise exception 'Invalid payout request';
  end if;
  if p_currency_code is null or length(p_currency_code) <> 3 or p_currency_code <> upper(p_currency_code) then
    raise exception 'Invalid payout currency';
  end if;

  select status into v_status from public.creator_monetization_profiles where user_id=v_user for update;
  if not public.is_tikora_account_active(v_user) then raise exception 'An active account is required'; end if;
  if coalesce(v_status,'') <> 'approved' then raise exception 'Creator monetisation approval is required before requesting a payout'; end if;

  select * into v_existing from public.creator_payout_requests
  where creator_id=v_user and idempotency_key=p_idempotency_key;
  if found then
    if v_existing.amount_minor <> p_amount_minor or v_existing.currency_code <> p_currency_code then
      raise exception 'Payout idempotency key was already used for a different request';
    end if;
    return v_existing.id;
  end if;

  select minimum_payout_minor into v_minimum from public.creator_studio_policy where id=true;
  if p_amount_minor < v_minimum then raise exception 'Payout request is below Tikora minimum payout'; end if;

  select coalesce(sum(greatest(l.net_amount_minor - coalesce(allocated.amount_minor,0),0)),0)
    into v_available
  from public.creator_cash_ledger l
  left join lateral (
    select sum(a.amount_minor) amount_minor
    from public.creator_payout_allocations a
    join public.creator_payout_requests p on p.id=a.payout_request_id
    where a.cash_ledger_id=l.id and p.status in ('requested','approved','processing','paid')
  ) allocated on true
  where l.creator_id=v_user and l.currency_code=p_currency_code and l.status='available';

  if p_amount_minor > v_available then raise exception 'Payout amount exceeds verified available cash earnings'; end if;

  insert into public.creator_payout_requests(creator_id,currency_code,amount_minor,idempotency_key,creator_note)
  values (v_user,p_currency_code,p_amount_minor,p_idempotency_key,left(coalesce(trim(p_creator_note),''),500))
  returning id into v_id;

  v_remaining := p_amount_minor;
  for v_row in
    select l.id, greatest(l.net_amount_minor - coalesce(allocated.amount_minor,0),0) as remaining
    from public.creator_cash_ledger l
    left join lateral (
      select sum(a.amount_minor) amount_minor
      from public.creator_payout_allocations a
      join public.creator_payout_requests p on p.id=a.payout_request_id
      where a.cash_ledger_id=l.id and p.status in ('requested','approved','processing','paid')
    ) allocated on true
    where l.creator_id=v_user and l.currency_code=p_currency_code and l.status='available'
    order by l.created_at,l.id
    for update of l
  loop
    exit when v_remaining <= 0;
    v_allocate := least(v_row.remaining,v_remaining);
    if v_allocate > 0 then
      insert into public.creator_payout_allocations(payout_request_id,cash_ledger_id,amount_minor)
      values (v_id,v_row.id,v_allocate);
      v_remaining := v_remaining-v_allocate;
    end if;
  end loop;
  if v_remaining <> 0 then raise exception 'Available cash changed during payout allocation; retry the request'; end if;
  return v_id;
end;
$$;
revoke all on function public.request_tikora_creator_payout(bigint,text,uuid,text) from public, anon;
grant execute on function public.request_tikora_creator_payout(bigint,text,uuid,text) to authenticated;

create or replace function public.admin_review_tikora_creator_monetization(
  p_user_id uuid, p_status text, p_compliance_status text, p_note text default null
)
returns boolean
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
begin
  perform public.require_tikora_admin();
  if p_status not in ('pending','approved','rejected','suspended')
     or p_compliance_status not in ('pending','cleared','flagged') then
    raise exception 'Invalid creator monetisation review status';
  end if;
  if p_status='approved' and p_compliance_status<>'cleared' then
    raise exception 'Compliance must be cleared before monetisation approval';
  end if;
  update public.creator_monetization_profiles
  set status=p_status, compliance_status=p_compliance_status,
      reviewed_at=now(), reviewed_by=auth.uid(),
      review_note=left(coalesce(trim(p_note),''),1000), updated_at=now()
  where user_id=p_user_id;
  if not found then raise exception 'Creator monetisation application was not found'; end if;
  insert into public.wallet_financial_audit(actor_user_id,action,details)
  values (auth.uid(),'creator_monetization_'||p_status,
    jsonb_build_object('creator_id',p_user_id,'compliance_status',p_compliance_status,'note',p_note));
  return true;
end;
$$;
revoke all on function public.admin_review_tikora_creator_monetization(uuid,text,text,text) from public, anon;
grant execute on function public.admin_review_tikora_creator_monetization(uuid,text,text,text) to authenticated;

create or replace function public.admin_review_tikora_creator_payout(
  p_payout_id uuid, p_status text, p_provider text default null,
  p_provider_payout_id text default null, p_note text default null
)
returns boolean
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare v_payout public.creator_payout_requests%rowtype;
begin
  perform public.require_tikora_admin();
  if p_status not in ('approved','rejected','processing','paid','failed') then
    raise exception 'Invalid payout status';
  end if;
  select * into v_payout from public.creator_payout_requests where id=p_payout_id for update;
  if not found then raise exception 'Payout request was not found'; end if;
  if (p_status='approved' and v_payout.status<>'requested')
    or (p_status='rejected' and v_payout.status<>'requested')
    or (p_status='processing' and v_payout.status<>'approved')
    or (p_status='paid' and v_payout.status<>'processing')
    or (p_status='failed' and v_payout.status not in ('approved','processing')) then
    raise exception 'Invalid payout state transition';
  end if;
  if p_status='paid' and (nullif(trim(p_provider),'') is null or nullif(trim(p_provider_payout_id),'') is null) then
    raise exception 'A verified provider payout reference is required before marking a payout paid';
  end if;
  update public.creator_payout_requests set
    status=p_status,
    payout_provider=coalesce(nullif(trim(p_provider),''),payout_provider),
    provider_payout_id=coalesce(nullif(trim(p_provider_payout_id),''),provider_payout_id),
    admin_note=left(coalesce(trim(p_note),''),1000),
    reviewed_at=case when p_status in ('approved','rejected') then now() else reviewed_at end,
    processed_at=case when p_status in ('paid','failed') then now() else processed_at end,
    updated_at=now()
  where id=p_payout_id;
  insert into public.wallet_financial_audit(actor_user_id,action,details)
  values (auth.uid(),'creator_payout_'||p_status,
    jsonb_build_object('payout_id',p_payout_id,'creator_id',v_payout.creator_id,
      'amount_minor',v_payout.amount_minor,'currency_code',v_payout.currency_code,
      'provider',p_provider,'provider_payout_id',p_provider_payout_id,'note',p_note));
  return true;
end;
$$;
revoke all on function public.admin_review_tikora_creator_payout(uuid,text,text,text,text) from public, anon;
grant execute on function public.admin_review_tikora_creator_payout(uuid,text,text,text,text) to authenticated;

commit;
 then raise exception 'Invalid payout request'; end if;

  select status into v_status from public.creator_monetization_profiles where user_id=v_user for update;
  if not public.is_tikora_account_active(v_user) then raise exception 'An active account is required'; end if;
  if coalesce(v_status,'') <> 'approved' then raise exception 'Creator monetisation approval is required before requesting a payout'; end if;

  select * into v_existing from public.creator_payout_requests
  where creator_id=v_user and idempotency_key=p_idempotency_key;
  if found then
    if v_existing.amount_minor <> p_amount_minor or v_existing.currency_code <> p_currency_code then
      raise exception 'Payout idempotency key was already used for a different request';
    end if;
    return v_existing.id;
  end if;

  select minimum_payout_minor into v_minimum from public.creator_studio_policy where id=true;
  if p_amount_minor < v_minimum then raise exception 'Payout request is below Tikora minimum payout'; end if;

  select coalesce(sum(greatest(l.net_amount_minor - coalesce(allocated.amount_minor,0),0)),0)
    into v_available
  from public.creator_cash_ledger l
  left join lateral (
    select sum(a.amount_minor) amount_minor
    from public.creator_payout_allocations a
    join public.creator_payout_requests p on p.id=a.payout_request_id
    where a.cash_ledger_id=l.id and p.status in ('requested','approved','processing','paid')
  ) allocated on true
  where l.creator_id=v_user and l.currency_code=p_currency_code and l.status='available';

  if p_amount_minor > v_available then raise exception 'Payout amount exceeds verified available cash earnings'; end if;

  insert into public.creator_payout_requests(creator_id,currency_code,amount_minor,idempotency_key,creator_note)
  values (v_user,p_currency_code,p_amount_minor,p_idempotency_key,left(coalesce(trim(p_creator_note),''),500))
  returning id into v_id;

  v_remaining := p_amount_minor;
  for v_row in
    select l.id, greatest(l.net_amount_minor - coalesce(allocated.amount_minor,0),0) as remaining
    from public.creator_cash_ledger l
    left join lateral (
      select sum(a.amount_minor) amount_minor
      from public.creator_payout_allocations a
      join public.creator_payout_requests p on p.id=a.payout_request_id
      where a.cash_ledger_id=l.id and p.status in ('requested','approved','processing','paid')
    ) allocated on true
    where l.creator_id=v_user and l.currency_code=p_currency_code and l.status='available'
    order by l.created_at,l.id
    for update of l
  loop
    exit when v_remaining <= 0;
    v_allocate := least(v_row.remaining,v_remaining);
    if v_allocate > 0 then
      insert into public.creator_payout_allocations(payout_request_id,cash_ledger_id,amount_minor)
      values (v_id,v_row.id,v_allocate);
      v_remaining := v_remaining-v_allocate;
    end if;
  end loop;
  if v_remaining <> 0 then raise exception 'Available cash changed during payout allocation; retry the request'; end if;
  return v_id;
end;
$$;
revoke all on function public.request_tikora_creator_payout(bigint,text,uuid,text) from public, anon;
grant execute on function public.request_tikora_creator_payout(bigint,text,uuid,text) to authenticated;

create or replace function public.admin_review_tikora_creator_monetization(
  p_user_id uuid, p_status text, p_compliance_status text, p_note text default null
)
returns boolean
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
begin
  perform public.require_tikora_admin();
  if p_status not in ('pending','approved','rejected','suspended')
     or p_compliance_status not in ('pending','cleared','flagged') then
    raise exception 'Invalid creator monetisation review status';
  end if;
  update public.creator_monetization_profiles
  set status=p_status, compliance_status=p_compliance_status,
      reviewed_at=now(), reviewed_by=auth.uid(),
      review_note=left(coalesce(trim(p_note),''),1000), updated_at=now()
  where user_id=p_user_id;
  if not found then raise exception 'Creator monetisation application was not found'; end if;
  insert into public.wallet_financial_audit(actor_user_id,action,details)
  values (auth.uid(),'creator_monetization_'||p_status,
    jsonb_build_object('creator_id',p_user_id,'compliance_status',p_compliance_status,'note',p_note));
  return true;
end;
$$;
revoke all on function public.admin_review_tikora_creator_monetization(uuid,text,text,text) from public, anon;
grant execute on function public.admin_review_tikora_creator_monetization(uuid,text,text,text) to authenticated;

create or replace function public.admin_review_tikora_creator_payout(
  p_payout_id uuid, p_status text, p_provider text default null,
  p_provider_payout_id text default null, p_note text default null
)
returns boolean
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare v_payout public.creator_payout_requests%rowtype;
begin
  perform public.require_tikora_admin();
  if p_status not in ('approved','rejected','processing','paid','failed') then
    raise exception 'Invalid payout status';
  end if;
  select * into v_payout from public.creator_payout_requests where id=p_payout_id for update;
  if not found then raise exception 'Payout request was not found'; end if;
  if (p_status='approved' and v_payout.status<>'requested')
    or (p_status='rejected' and v_payout.status<>'requested')
    or (p_status='processing' and v_payout.status<>'approved')
    or (p_status='paid' and v_payout.status<>'processing')
    or (p_status='failed' and v_payout.status not in ('approved','processing')) then
    raise exception 'Invalid payout state transition';
  end if;
  if p_status='paid' and (nullif(trim(p_provider),'') is null or nullif(trim(p_provider_payout_id),'') is null) then
    raise exception 'A verified provider payout reference is required before marking a payout paid';
  end if;
  update public.creator_payout_requests set
    status=p_status,
    payout_provider=coalesce(nullif(trim(p_provider),''),payout_provider),
    provider_payout_id=coalesce(nullif(trim(p_provider_payout_id),''),provider_payout_id),
    admin_note=left(coalesce(trim(p_note),''),1000),
    reviewed_at=case when p_status in ('approved','rejected') then now() else reviewed_at end,
    processed_at=case when p_status in ('paid','failed') then now() else processed_at end,
    updated_at=now()
  where id=p_payout_id;
  insert into public.wallet_financial_audit(actor_user_id,action,details)
  values (auth.uid(),'creator_payout_'||p_status,
    jsonb_build_object('payout_id',p_payout_id,'creator_id',v_payout.creator_id,
      'amount_minor',v_payout.amount_minor,'currency_code',v_payout.currency_code,
      'provider',p_provider,'provider_payout_id',p_provider_payout_id,'note',p_note));
  return true;
end;
$$;
revoke all on function public.admin_review_tikora_creator_payout(uuid,text,text,text,text) from public, anon;
grant execute on function public.admin_review_tikora_creator_payout(uuid,text,text,text,text) to authenticated;

commit;
