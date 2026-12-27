-- TIKORA Admin Center: financial operations foundation.
-- Additive only. Existing merchant checkout, wallet, cash ledger and payment integrations are untouched.

create table if not exists public.tikora_admin_service_providers (
  id uuid primary key default gen_random_uuid(),
  provider_key text not null unique check (provider_key ~ '^[a-z0-9][a-z0-9-]{0,119}$'),
  provider_name text not null check (length(btrim(provider_name)) between 2 and 160),
  official_url text,
  service_category text not null,
  account_owner text,
  account_identifier_masked text,
  connected_status text not null default 'not_registered'
    check (connected_status in ('not_registered','planned','registration_pending','active','free_plan','paid_plan','payment_pending','overdue','suspended','cancelled','disconnected','requires_attention')),
  subscription_name text,
  package_name text,
  package_limitations jsonb not null default '{}'::jsonb,
  setup_fee numeric(18,4) not null default 0 check (setup_fee >= 0),
  monthly_price numeric(18,4) not null default 0 check (monthly_price >= 0),
  annual_price numeric(18,4) not null default 0 check (annual_price >= 0),
  renewal_price numeric(18,4) not null default 0 check (renewal_price >= 0),
  usage_based_fee numeric(18,4) not null default 0 check (usage_based_fee >= 0),
  transaction_fee numeric(18,4) not null default 0 check (transaction_fee >= 0),
  tax_amount numeric(18,4) not null default 0 check (tax_amount >= 0),
  billing_currency char(3) not null default 'USD' check (billing_currency ~ '^[A-Z]{3}$'),
  payment_method_reference_masked text,
  last_payment_date date,
  renewal_date date,
  cancellation_policy text,
  invoice_location text,
  support_contact text,
  integration_method text,
  api_available boolean not null default false,
  api_connection_status text not null default 'not_connected'
    check (api_connection_status in ('not_connected','connected','failed','manual_provider_action_required')),
  last_synchronized_at timestamptz,
  monthly_consumption jsonb not null default '{}'::jsonb,
  annual_spending numeric(18,4) not null default 0 check (annual_spending >= 0),
  service_importance text not null default 'normal' check (service_importance in ('critical','high','normal','low')),
  department text not null default 'Business operations',
  notes text not null default '',
  created_by uuid references auth.users(id) on delete set null,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.tikora_admin_subscriptions (
  id uuid primary key default gen_random_uuid(),
  provider_id uuid not null references public.tikora_admin_service_providers(id) on delete restrict,
  plan_name text not null,
  plan_type text not null default 'free' check (plan_type in ('free','paid','usage_based','one_time')),
  start_date date,
  next_payment_date date,
  renewal_frequency text not null default 'monthly' check (renewal_frequency in ('monthly','quarterly','semi_annual','annual','one_time','usage_based','none')),
  auto_renewal boolean not null default false,
  monthly_amount numeric(18,4) not null default 0 check (monthly_amount >= 0),
  annual_amount numeric(18,4) not null default 0 check (annual_amount >= 0),
  currency char(3) not null default 'USD' check (currency ~ '^[A-Z]{3}$'),
  included_usage jsonb not null default '{}'::jsonb,
  actual_usage jsonb not null default '{}'::jsonb,
  overage_amount numeric(18,4) not null default 0 check (overage_amount >= 0),
  cancellation_terms text,
  status text not null default 'active' check (status in ('active','free_plan','payment_pending','overdue','suspended','cancelled','disconnected','requires_attention')),
  provider_billing_url text,
  notes text not null default '',
  created_by uuid references auth.users(id) on delete set null,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.tikora_admin_invoices (
  id uuid primary key default gen_random_uuid(),
  invoice_number text not null unique check (length(btrim(invoice_number)) between 1 and 120),
  provider_id uuid references public.tikora_admin_service_providers(id) on delete restrict,
  subscription_id uuid references public.tikora_admin_subscriptions(id) on delete set null,
  description text not null,
  invoice_date date,
  due_date date,
  amount numeric(18,4) not null check (amount >= 0),
  tax numeric(18,4) not null default 0 check (tax >= 0),
  total numeric(18,4) not null check (total >= 0),
  currency char(3) not null default 'USD' check (currency ~ '^[A-Z]{3}$'),
  exchange_rate_to_usd numeric(20,8),
  exchange_rate_to_jmd numeric(20,8),
  exchange_rate_date date,
  department text not null default 'Business operations',
  status text not null default 'received'
    check (status in ('received','under_review','awaiting_approval','approved','payment_scheduled','payment_initiated','paid','partially_paid','failed','disputed','overdue','cancelled')),
  approval_status text not null default 'pending' check (approval_status in ('pending','approved','rejected','not_required')),
  invoice_file_path text,
  payment_reference text,
  receipt_file_path text,
  actual_paid_amount numeric(18,4) not null default 0 check (actual_paid_amount >= 0),
  paid_at timestamptz,
  notes text not null default '',
  created_by uuid references auth.users(id) on delete set null,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.tikora_admin_budgets (
  id uuid primary key default gen_random_uuid(),
  department_key text not null unique check (length(btrim(department_key)) between 2 and 120),
  department_name text not null,
  monthly_budget numeric(18,4) not null default 0 check (monthly_budget >= 0),
  annual_budget numeric(18,4) not null default 0 check (annual_budget >= 0),
  currency char(3) not null default 'USD' check (currency ~ '^[A-Z]{3}$'),
  department_manager text,
  notes text not null default '',
  active boolean not null default true,
  created_by uuid references auth.users(id) on delete set null,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.tikora_admin_expenses (
  id uuid primary key default gen_random_uuid(),
  expense_reference text,
  provider_id uuid references public.tikora_admin_service_providers(id) on delete restrict,
  description text not null,
  department text not null,
  expense_date date not null default current_date,
  amount numeric(18,4) not null check (amount >= 0),
  currency char(3) not null default 'USD' check (currency ~ '^[A-Z]{3}$'),
  exchange_rate_to_usd numeric(20,8),
  exchange_rate_to_jmd numeric(20,8),
  exchange_rate_date date,
  payment_status text not null default 'recorded' check (payment_status in ('recorded','pending','paid','failed','refunded','disputed')),
  invoice_reference text,
  receipt_reference text,
  notes text not null default '',
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.tikora_admin_finance_audit (
  id bigint generated always as identity primary key,
  actor_user_id uuid references auth.users(id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists tikora_admin_providers_created_by_idx on public.tikora_admin_service_providers(created_by);
create index if not exists tikora_admin_providers_updated_by_idx on public.tikora_admin_service_providers(updated_by);
create index if not exists tikora_admin_subscriptions_provider_idx on public.tikora_admin_subscriptions(provider_id);
create index if not exists tikora_admin_subscriptions_created_by_idx on public.tikora_admin_subscriptions(created_by);
create index if not exists tikora_admin_subscriptions_updated_by_idx on public.tikora_admin_subscriptions(updated_by);
create index if not exists tikora_admin_invoices_subscription_idx on public.tikora_admin_invoices(subscription_id);
create index if not exists tikora_admin_invoices_created_by_idx on public.tikora_admin_invoices(created_by);
create index if not exists tikora_admin_invoices_updated_by_idx on public.tikora_admin_invoices(updated_by);
create index if not exists tikora_admin_budgets_created_by_idx on public.tikora_admin_budgets(created_by);
create index if not exists tikora_admin_budgets_updated_by_idx on public.tikora_admin_budgets(updated_by);
create index if not exists tikora_admin_expenses_provider_idx on public.tikora_admin_expenses(provider_id);
create index if not exists tikora_admin_expenses_created_by_idx on public.tikora_admin_expenses(created_by);
create index if not exists tikora_admin_finance_audit_actor_idx on public.tikora_admin_finance_audit(actor_user_id);
create index if not exists tikora_admin_providers_category_idx on public.tikora_admin_service_providers(service_category,provider_name);
create index if not exists tikora_admin_providers_renewal_idx on public.tikora_admin_service_providers(renewal_date) where renewal_date is not null;
create index if not exists tikora_admin_subscriptions_due_idx on public.tikora_admin_subscriptions(next_payment_date) where status not in ('cancelled','disconnected');
create index if not exists tikora_admin_invoices_due_idx on public.tikora_admin_invoices(due_date,status);
create index if not exists tikora_admin_invoices_provider_idx on public.tikora_admin_invoices(provider_id,invoice_date desc);
create index if not exists tikora_admin_expenses_date_idx on public.tikora_admin_expenses(expense_date desc);
create index if not exists tikora_admin_finance_audit_created_idx on public.tikora_admin_finance_audit(created_at desc);

alter table public.tikora_admin_service_providers enable row level security;
alter table public.tikora_admin_service_providers force row level security;
alter table public.tikora_admin_subscriptions enable row level security;
alter table public.tikora_admin_subscriptions force row level security;
alter table public.tikora_admin_invoices enable row level security;
alter table public.tikora_admin_invoices force row level security;
alter table public.tikora_admin_budgets enable row level security;
alter table public.tikora_admin_budgets force row level security;
alter table public.tikora_admin_expenses enable row level security;
alter table public.tikora_admin_expenses force row level security;
alter table public.tikora_admin_finance_audit enable row level security;
alter table public.tikora_admin_finance_audit force row level security;

revoke all on public.tikora_admin_service_providers,public.tikora_admin_subscriptions,public.tikora_admin_invoices,public.tikora_admin_budgets,public.tikora_admin_expenses,public.tikora_admin_finance_audit from public,anon,authenticated;
grant select,insert,update,delete on public.tikora_admin_service_providers,public.tikora_admin_subscriptions,public.tikora_admin_invoices,public.tikora_admin_budgets,public.tikora_admin_expenses,public.tikora_admin_finance_audit to service_role;
grant usage,select on sequence public.tikora_admin_finance_audit_id_seq to service_role;

insert into public.tikora_admin_service_providers(provider_key,provider_name,official_url,service_category,connected_status,api_available,api_connection_status,department,service_importance,notes)
values
('namecheap','Namecheap','https://www.namecheap.com/','Domain and DNS','planned',true,'not_connected','Domain and websites','high','Candidate provider record. Connection and ownership have not been verified.'),
('cloudflare','Cloudflare','https://www.cloudflare.com/','Domain and DNS','planned',true,'not_connected','Domain and websites','critical','Candidate provider record. Connection and ownership have not been verified.'),
('github','GitHub','https://github.com/','Code and development','active',true,'not_connected','Hosting and infrastructure','critical','Existing repository host; API connection status requires a live test.'),
('render','Render','https://render.com/','Application hosting and backend','active',true,'not_connected','Hosting and infrastructure','critical','Existing hosting provider; API connection status requires a live test.'),
('supabase','Supabase','https://supabase.com/','Application hosting and backend','active',true,'not_connected','Database and backend','critical','Existing database/auth provider; API connection status requires a live test.'),
('livekit','LiveKit','https://livekit.io/','Audio, video and live streaming','requires_attention',true,'not_connected','Live streaming and calls','critical','Existing provider. Do not mark connected until credential health succeeds.'),
('bunny-net','Bunny.net','https://bunny.net/','Audio, video and live streaming','planned',true,'not_connected','Storage and media','normal','Candidate only; do not create an account automatically.'),
('google-play','Google Play Console','https://play.google.com/console/','Android publishing','planned',false,'not_connected','Mobile applications','high','Publishing account connection requires owner action.'),
('apple-developer','Apple Developer','https://developer.apple.com/','Apple publishing','planned',false,'not_connected','Mobile applications','high','Publishing account connection requires owner action.'),
('huawei-appgallery','Huawei AppGallery','https://appgallery.huawei.com/','Additional application stores','planned',false,'not_connected','Mobile applications','low','Candidate only.'),
('google-workspace','Google Workspace','https://workspace.google.com/','Business email','planned',true,'not_connected','Email and communications','high','Candidate only; no account status inferred.'),
('resend','Resend','https://resend.com/','Transactional email','planned',true,'not_connected','Email and communications','normal','Candidate only; no account status inferred.'),
('twilio','Twilio','https://www.twilio.com/','SMS and communications','planned',true,'not_connected','Email and communications','normal','Candidate only; no account status inferred.'),
('paypal','PayPal','https://www.paypal.com/','Payment processing','requires_attention',true,'not_connected','Marketplace operations','critical','Existing TIKORA payment integration; do not change checkout or credentials.'),
('wipay','WiPay','https://wipayfinancial.com/','Payment processing','requires_attention',true,'not_connected','Marketplace operations','high','Existing TIKORA payment integration; do not change checkout or credentials.'),
('posthog','PostHog','https://posthog.com/','Analytics','planned',true,'not_connected','Analytics and monitoring','normal','Candidate only.'),
('sentry','Sentry','https://sentry.io/','Application monitoring','planned',true,'not_connected','Analytics and monitoring','high','Candidate only.'),
('cloudflare-r2','Cloudflare R2','https://www.cloudflare.com/developer-platform/r2/','Cloud storage','planned',true,'not_connected','Storage and media','normal','Candidate only; prefer existing Supabase Storage where suitable.'),
('1password','1Password','https://1password.com/','Password security','planned',true,'not_connected','Security','high','Candidate only; do not create an account automatically.'),
('openai','OpenAI','https://openai.com/','AI services','planned',true,'not_connected','AI services','normal','Candidate only; API connection status requires a live test.'),
('zoho-books','Zoho Books','https://www.zoho.com/books/','Business operations','planned',true,'not_connected','Legal and accounting','normal','Candidate only; no accounting integration assumed.'),
('quickbooks','QuickBooks','https://quickbooks.intuit.com/','Business operations','planned',true,'not_connected','Legal and accounting','normal','Candidate only; no accounting integration assumed.')
on conflict(provider_key) do nothing;

create or replace function public.admin_finance_get()
returns jsonb
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
begin
  if not public.tikora_admin_portal_is_owner() then
    raise exception 'Owner authorization required' using errcode='42501';
  end if;
  return jsonb_build_object(
    'providers',(select coalesce(jsonb_agg(to_jsonb(p) order by p.service_category,p.provider_name),'[]'::jsonb) from public.tikora_admin_service_providers p),
    'subscriptions',(select coalesce(jsonb_agg(to_jsonb(s)||jsonb_build_object('provider_name',p.provider_name,'provider_url',p.official_url) order by s.next_payment_date nulls last),'[]'::jsonb) from public.tikora_admin_subscriptions s join public.tikora_admin_service_providers p on p.id=s.provider_id),
    'invoices',(select coalesce(jsonb_agg(to_jsonb(i)||jsonb_build_object('provider_name',p.provider_name) order by i.due_date nulls last),'[]'::jsonb) from public.tikora_admin_invoices i left join public.tikora_admin_service_providers p on p.id=i.provider_id),
    'budgets',(select coalesce(jsonb_agg(to_jsonb(b) order by b.department_name),'[]'::jsonb) from public.tikora_admin_budgets b where b.active),
    'expenses',(select coalesce(jsonb_agg(to_jsonb(e) order by e.expense_date desc),'[]'::jsonb) from public.tikora_admin_expenses e),
    'summary',jsonb_build_object(
      'provider_count',(select count(*) from public.tikora_admin_service_providers),
      'active_services',(select count(*) from public.tikora_admin_service_providers where connected_status in ('active','free_plan','paid_plan')),
      'upcoming_renewals',(select count(*) from public.tikora_admin_service_providers where renewal_date between current_date and current_date+30),
      'pending_invoices',(select count(*) from public.tikora_admin_invoices where status not in ('paid','cancelled')),
      'overdue_invoices',(select count(*) from public.tikora_admin_invoices where status='overdue' or (due_date<current_date and status not in ('paid','cancelled'))),
      'monthly_budget',(select coalesce(sum(monthly_budget),0) from public.tikora_admin_budgets where active and currency='USD'),
      'annual_budget',(select coalesce(sum(annual_budget),0) from public.tikora_admin_budgets where active and currency='USD'),
      'recorded_expenses_month',(select coalesce(sum(amount),0) from public.tikora_admin_expenses where payment_status='paid' and currency='USD' and expense_date>=date_trunc('month',current_date)::date),
      'recorded_expenses_year',(select coalesce(sum(amount),0) from public.tikora_admin_expenses where payment_status='paid' and currency='USD' and expense_date>=date_trunc('year',current_date)::date)
    )
  );
end;
$$;

create or replace function public.admin_finance_save_provider(p_payload jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare v_id uuid; v_key text;
begin
  if not public.tikora_admin_portal_is_owner() then raise exception 'Owner authorization required' using errcode='42501'; end if;
  v_key=lower(trim(coalesce(p_payload->>'provider_key','')));
  if v_key !~ '^[a-z0-9][a-z0-9-]{0,119}$' then raise exception 'Invalid provider key'; end if;
  v_id=nullif(p_payload->>'id','')::uuid;
  if v_id is null then
    insert into public.tikora_admin_service_providers(provider_key,provider_name,official_url,service_category,connected_status,account_owner,account_identifier_masked,subscription_name,package_name,package_limitations,setup_fee,monthly_price,annual_price,renewal_price,usage_based_fee,transaction_fee,tax_amount,billing_currency,renewal_date,cancellation_policy,support_contact,integration_method,api_available,api_connection_status,service_importance,department,notes,created_by,updated_by)
    values(v_key,trim(p_payload->>'provider_name'),nullif(p_payload->>'official_url',''),coalesce(nullif(p_payload->>'service_category',''),'Business operations'),coalesce(nullif(p_payload->>'connected_status',''),'not_registered'),nullif(p_payload->>'account_owner',''),nullif(p_payload->>'account_identifier_masked',''),nullif(p_payload->>'subscription_name',''),nullif(p_payload->>'package_name',''),coalesce(p_payload->'package_limitations','{}'::jsonb),coalesce(nullif(p_payload->>'setup_fee','')::numeric,0),coalesce(nullif(p_payload->>'monthly_price','')::numeric,0),coalesce(nullif(p_payload->>'annual_price','')::numeric,0),coalesce(nullif(p_payload->>'renewal_price','')::numeric,0),coalesce(nullif(p_payload->>'usage_based_fee','')::numeric,0),coalesce(nullif(p_payload->>'transaction_fee','')::numeric,0),coalesce(nullif(p_payload->>'tax_amount','')::numeric,0),coalesce(nullif(p_payload->>'billing_currency',''),'USD'),nullif(p_payload->>'renewal_date','')::date,nullif(p_payload->>'cancellation_policy',''),nullif(p_payload->>'support_contact',''),nullif(p_payload->>'integration_method',''),coalesce((p_payload->>'api_available')::boolean,false),coalesce(nullif(p_payload->>'api_connection_status',''),'not_connected'),coalesce(nullif(p_payload->>'service_importance',''),'normal'),coalesce(nullif(p_payload->>'department',''),'Business operations'),coalesce(p_payload->>'notes',''),auth.uid(),auth.uid()) returning id into v_id;
  else
    update public.tikora_admin_service_providers set provider_name=trim(p_payload->>'provider_name'),official_url=nullif(p_payload->>'official_url',''),service_category=coalesce(nullif(p_payload->>'service_category',''),service_category),connected_status=coalesce(nullif(p_payload->>'connected_status',''),connected_status),account_owner=nullif(p_payload->>'account_owner',''),account_identifier_masked=nullif(p_payload->>'account_identifier_masked',''),subscription_name=nullif(p_payload->>'subscription_name',''),package_name=nullif(p_payload->>'package_name',''),package_limitations=coalesce(p_payload->'package_limitations',package_limitations),setup_fee=coalesce(nullif(p_payload->>'setup_fee','')::numeric,setup_fee),monthly_price=coalesce(nullif(p_payload->>'monthly_price','')::numeric,monthly_price),annual_price=coalesce(nullif(p_payload->>'annual_price','')::numeric,annual_price),renewal_price=coalesce(nullif(p_payload->>'renewal_price','')::numeric,renewal_price),usage_based_fee=coalesce(nullif(p_payload->>'usage_based_fee','')::numeric,usage_based_fee),transaction_fee=coalesce(nullif(p_payload->>'transaction_fee','')::numeric,transaction_fee),tax_amount=coalesce(nullif(p_payload->>'tax_amount','')::numeric,tax_amount),billing_currency=coalesce(nullif(p_payload->>'billing_currency',''),billing_currency),renewal_date=nullif(p_payload->>'renewal_date','')::date,cancellation_policy=nullif(p_payload->>'cancellation_policy',''),support_contact=nullif(p_payload->>'support_contact',''),integration_method=nullif(p_payload->>'integration_method',''),api_available=coalesce((p_payload->>'api_available')::boolean,api_available),api_connection_status=coalesce(nullif(p_payload->>'api_connection_status',''),api_connection_status),service_importance=coalesce(nullif(p_payload->>'service_importance',''),service_importance),department=coalesce(nullif(p_payload->>'department',''),department),notes=coalesce(p_payload->>'notes',notes),updated_by=auth.uid(),updated_at=now() where id=v_id;
    if not found then raise exception 'Provider record not found'; end if;
  end if;
  insert into public.tikora_admin_finance_audit(actor_user_id,action,entity_type,entity_id,details) values(auth.uid(),'provider_saved','provider',v_id,jsonb_build_object('provider_key',v_key));
  return v_id;
end;
$$;

create or replace function public.admin_finance_save_subscription(p_payload jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare v_id uuid;
begin
  if not public.tikora_admin_portal_is_owner() then raise exception 'Owner authorization required' using errcode='42501'; end if;
  v_id=nullif(p_payload->>'id','')::uuid;
  if v_id is null then
    insert into public.tikora_admin_subscriptions(provider_id,plan_name,plan_type,start_date,next_payment_date,renewal_frequency,auto_renewal,monthly_amount,annual_amount,currency,included_usage,actual_usage,overage_amount,cancellation_terms,status,provider_billing_url,notes,created_by,updated_by)
    values((p_payload->>'provider_id')::uuid,trim(p_payload->>'plan_name'),coalesce(nullif(p_payload->>'plan_type',''),'free'),nullif(p_payload->>'start_date','')::date,nullif(p_payload->>'next_payment_date','')::date,coalesce(nullif(p_payload->>'renewal_frequency',''),'monthly'),coalesce((p_payload->>'auto_renewal')::boolean,false),coalesce(nullif(p_payload->>'monthly_amount','')::numeric,0),coalesce(nullif(p_payload->>'annual_amount','')::numeric,0),coalesce(nullif(p_payload->>'currency',''),'USD'),coalesce(p_payload->'included_usage','{}'::jsonb),coalesce(p_payload->'actual_usage','{}'::jsonb),coalesce(nullif(p_payload->>'overage_amount','')::numeric,0),nullif(p_payload->>'cancellation_terms',''),coalesce(nullif(p_payload->>'status',''),'active'),nullif(p_payload->>'provider_billing_url',''),coalesce(p_payload->>'notes',''),auth.uid(),auth.uid()) returning id into v_id;
  else
    update public.tikora_admin_subscriptions set provider_id=(p_payload->>'provider_id')::uuid,plan_name=trim(p_payload->>'plan_name'),plan_type=coalesce(nullif(p_payload->>'plan_type',''),plan_type),start_date=nullif(p_payload->>'start_date','')::date,next_payment_date=nullif(p_payload->>'next_payment_date','')::date,renewal_frequency=coalesce(nullif(p_payload->>'renewal_frequency',''),renewal_frequency),auto_renewal=coalesce((p_payload->>'auto_renewal')::boolean,auto_renewal),monthly_amount=coalesce(nullif(p_payload->>'monthly_amount','')::numeric,monthly_amount),annual_amount=coalesce(nullif(p_payload->>'annual_amount','')::numeric,annual_amount),currency=coalesce(nullif(p_payload->>'currency',''),currency),included_usage=coalesce(p_payload->'included_usage',included_usage),actual_usage=coalesce(p_payload->'actual_usage',actual_usage),overage_amount=coalesce(nullif(p_payload->>'overage_amount','')::numeric,overage_amount),cancellation_terms=nullif(p_payload->>'cancellation_terms',''),status=coalesce(nullif(p_payload->>'status',''),status),provider_billing_url=nullif(p_payload->>'provider_billing_url',''),notes=coalesce(p_payload->>'notes',notes),updated_by=auth.uid(),updated_at=now() where id=v_id;
    if not found then raise exception 'Subscription record not found'; end if;
  end if;
  insert into public.tikora_admin_finance_audit(actor_user_id,action,entity_type,entity_id,details) values(auth.uid(),'subscription_saved','subscription',v_id,jsonb_build_object('plan_name',p_payload->>'plan_name'));
  return v_id;
end;
$$;

create or replace function public.admin_finance_save_invoice(p_payload jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare v_id uuid;
begin
  if not public.tikora_admin_portal_is_owner() then raise exception 'Owner authorization required' using errcode='42501'; end if;
  v_id=nullif(p_payload->>'id','')::uuid;
  if coalesce(p_payload->>'status','received')='paid' and (nullif(p_payload->>'payment_reference','') is null or coalesce(nullif(p_payload->>'actual_paid_amount','')::numeric,0) < coalesce(nullif(p_payload->>'total','')::numeric,0) or nullif(p_payload->>'paid_at','') is null) then raise exception 'A paid invoice requires a provider payment reference, full confirmed paid amount and payment date'; end if;
  if v_id is null then
    insert into public.tikora_admin_invoices(invoice_number,provider_id,subscription_id,description,invoice_date,due_date,amount,tax,total,currency,exchange_rate_to_usd,exchange_rate_to_jmd,exchange_rate_date,department,status,approval_status,invoice_file_path,payment_reference,receipt_file_path,actual_paid_amount,paid_at,notes,created_by,updated_by)
    values(trim(p_payload->>'invoice_number'),nullif(p_payload->>'provider_id','')::uuid,nullif(p_payload->>'subscription_id','')::uuid,trim(p_payload->>'description'),nullif(p_payload->>'invoice_date','')::date,nullif(p_payload->>'due_date','')::date,(p_payload->>'amount')::numeric,coalesce(nullif(p_payload->>'tax','')::numeric,0),(p_payload->>'total')::numeric,coalesce(nullif(p_payload->>'currency',''),'USD'),nullif(p_payload->>'exchange_rate_to_usd','')::numeric,nullif(p_payload->>'exchange_rate_to_jmd','')::numeric,nullif(p_payload->>'exchange_rate_date','')::date,coalesce(nullif(p_payload->>'department',''),'Business operations'),coalesce(nullif(p_payload->>'status',''),'received'),coalesce(nullif(p_payload->>'approval_status',''),'pending'),nullif(p_payload->>'invoice_file_path',''),nullif(p_payload->>'payment_reference',''),nullif(p_payload->>'receipt_file_path',''),coalesce(nullif(p_payload->>'actual_paid_amount','')::numeric,0),nullif(p_payload->>'paid_at','')::timestamptz,coalesce(p_payload->>'notes',''),auth.uid(),auth.uid()) returning id into v_id;
  else
    update public.tikora_admin_invoices set invoice_number=trim(p_payload->>'invoice_number'),provider_id=nullif(p_payload->>'provider_id','')::uuid,subscription_id=nullif(p_payload->>'subscription_id','')::uuid,description=trim(p_payload->>'description'),invoice_date=nullif(p_payload->>'invoice_date','')::date,due_date=nullif(p_payload->>'due_date','')::date,amount=(p_payload->>'amount')::numeric,tax=coalesce(nullif(p_payload->>'tax','')::numeric,0),total=(p_payload->>'total')::numeric,currency=coalesce(nullif(p_payload->>'currency',''),'USD'),exchange_rate_to_usd=nullif(p_payload->>'exchange_rate_to_usd','')::numeric,exchange_rate_to_jmd=nullif(p_payload->>'exchange_rate_to_jmd','')::numeric,exchange_rate_date=nullif(p_payload->>'exchange_rate_date','')::date,department=coalesce(nullif(p_payload->>'department',''),department),status=coalesce(nullif(p_payload->>'status',''),status),approval_status=coalesce(nullif(p_payload->>'approval_status',''),approval_status),invoice_file_path=nullif(p_payload->>'invoice_file_path',''),payment_reference=nullif(p_payload->>'payment_reference',''),receipt_file_path=nullif(p_payload->>'receipt_file_path',''),actual_paid_amount=coalesce(nullif(p_payload->>'actual_paid_amount','')::numeric,actual_paid_amount),paid_at=nullif(p_payload->>'paid_at','')::timestamptz,notes=coalesce(p_payload->>'notes',notes),updated_by=auth.uid(),updated_at=now() where id=v_id;
    if not found then raise exception 'Invoice record not found'; end if;
  end if;
  insert into public.tikora_admin_finance_audit(actor_user_id,action,entity_type,entity_id,details) values(auth.uid(),'invoice_saved','invoice',v_id,jsonb_build_object('invoice_number',p_payload->>'invoice_number','status',p_payload->>'status'));
  return v_id;
end;
$$;

create or replace function public.admin_finance_save_budget(p_payload jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare v_id uuid;
begin
  if not public.tikora_admin_portal_is_owner() then raise exception 'Owner authorization required' using errcode='42501'; end if;
  insert into public.tikora_admin_budgets(department_key,department_name,monthly_budget,annual_budget,currency,department_manager,notes,active,created_by,updated_by)
  values(lower(trim(p_payload->>'department_key')),trim(p_payload->>'department_name'),coalesce(nullif(p_payload->>'monthly_budget','')::numeric,0),coalesce(nullif(p_payload->>'annual_budget','')::numeric,0),coalesce(nullif(p_payload->>'currency',''),'USD'),nullif(p_payload->>'department_manager',''),coalesce(p_payload->>'notes',''),true,auth.uid(),auth.uid())
  on conflict(department_key) do update set department_name=excluded.department_name,monthly_budget=excluded.monthly_budget,annual_budget=excluded.annual_budget,currency=excluded.currency,department_manager=excluded.department_manager,notes=excluded.notes,active=true,updated_by=auth.uid(),updated_at=now()
  returning id into v_id;
  insert into public.tikora_admin_finance_audit(actor_user_id,action,entity_type,entity_id,details) values(auth.uid(),'budget_saved','budget',v_id,jsonb_build_object('department_key',p_payload->>'department_key'));
  return v_id;
end;
$$;

create or replace function public.admin_finance_save_expense(p_payload jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare v_id uuid;
begin
  if not public.tikora_admin_portal_is_owner() then raise exception 'Owner authorization required' using errcode='42501'; end if;
  insert into public.tikora_admin_expenses(expense_reference,provider_id,description,department,expense_date,amount,currency,exchange_rate_to_usd,exchange_rate_to_jmd,exchange_rate_date,payment_status,invoice_reference,receipt_reference,notes,created_by)
  values(nullif(p_payload->>'expense_reference',''),nullif(p_payload->>'provider_id','')::uuid,trim(p_payload->>'description'),coalesce(nullif(p_payload->>'department',''),'Business operations'),coalesce(nullif(p_payload->>'expense_date','')::date,current_date),(p_payload->>'amount')::numeric,coalesce(nullif(p_payload->>'currency',''),'USD'),nullif(p_payload->>'exchange_rate_to_usd','')::numeric,nullif(p_payload->>'exchange_rate_to_jmd','')::numeric,nullif(p_payload->>'exchange_rate_date','')::date,coalesce(nullif(p_payload->>'payment_status',''),'recorded'),nullif(p_payload->>'invoice_reference',''),nullif(p_payload->>'receipt_reference',''),coalesce(p_payload->>'notes',''),auth.uid()) returning id into v_id;
  insert into public.tikora_admin_finance_audit(actor_user_id,action,entity_type,entity_id,details) values(auth.uid(),'expense_recorded','expense',v_id,jsonb_build_object('department',p_payload->>'department','amount',p_payload->>'amount','currency',p_payload->>'currency'));
  return v_id;
end;
$$;

create or replace function public.admin_finance_audit_events(p_limit integer default 100)
returns jsonb
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
begin
  if not public.tikora_admin_portal_is_owner() then raise exception 'Owner authorization required' using errcode='42501'; end if;
  return coalesce((select jsonb_agg(to_jsonb(a) order by a.created_at desc) from (select * from public.tikora_admin_finance_audit order by created_at desc limit greatest(1,least(coalesce(p_limit,100),500))) a),'[]'::jsonb);
end;
$$;

create or replace function public.tikora_admin_finance_audit_immutable()
returns trigger
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
begin
  raise exception 'Financial audit events are append-only' using errcode='55000';
end;
$$;

drop trigger if exists tikora_admin_finance_audit_immutable_trg on public.tikora_admin_finance_audit;
create trigger tikora_admin_finance_audit_immutable_trg before update or delete on public.tikora_admin_finance_audit for each row execute function public.tikora_admin_finance_audit_immutable();

revoke all on function public.admin_finance_get() from public,anon;
revoke all on function public.admin_finance_save_provider(jsonb) from public,anon;
revoke all on function public.admin_finance_save_subscription(jsonb) from public,anon;
revoke all on function public.admin_finance_save_invoice(jsonb) from public,anon;
revoke all on function public.admin_finance_save_budget(jsonb) from public,anon;
revoke all on function public.admin_finance_save_expense(jsonb) from public,anon;
revoke all on function public.admin_finance_audit_events(integer) from public,anon;
revoke all on function public.tikora_admin_finance_audit_immutable() from public,anon,authenticated;
grant execute on function public.admin_finance_get() to authenticated;
grant execute on function public.admin_finance_save_provider(jsonb) to authenticated;
grant execute on function public.admin_finance_save_subscription(jsonb) to authenticated;
grant execute on function public.admin_finance_save_invoice(jsonb) to authenticated;
grant execute on function public.admin_finance_save_budget(jsonb) to authenticated;
grant execute on function public.admin_finance_save_expense(jsonb) to authenticated;
grant execute on function public.admin_finance_audit_events(integer) to authenticated;
