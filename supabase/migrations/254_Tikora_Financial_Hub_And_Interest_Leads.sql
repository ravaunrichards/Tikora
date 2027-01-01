-- 254: TIKORA Financial product catalogue and customer-interest CRM.
-- Additive only. This does not activate regulated products, move funds, store card data,
-- create bank deposits, or imply that any provider has approved TIKORA.
begin;

create table if not exists public.tikora_financial_products (
  product_key text primary key check (product_key ~ '^[a-z0-9][a-z0-9-]{1,119}$'),
  category text not null check (category in ('payments','mobile_topup','bill_payments','insurance','savings','investments','loans','credit','accounts','cards','rewards','loyalty','support')),
  product_name text not null check (char_length(btrim(product_name)) between 2 and 160),
  description text not null default '',
  jurisdiction_code char(2) not null default 'JM' check (jurisdiction_code ~ '^[A-Z]{2}$'),
  availability_status text not null default 'partner_required'
    check (availability_status in ('planned','partner_required','awaiting_approval','available','suspended')),
  provider_name text,
  official_url text,
  product_terms jsonb not null default '{}'::jsonb,
  customer_visible boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.tikora_financial_interest_leads (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  product_key text not null references public.tikora_financial_products(product_key) on update cascade on delete restrict,
  product_category text not null,
  product_name text not null,
  customer_name text not null check (char_length(btrim(customer_name)) between 2 and 120),
  email text not null check (char_length(btrim(email)) between 5 and 254),
  phone text not null check (char_length(btrim(phone)) between 7 and 32),
  country_code char(2) not null default 'JM' check (country_code ~ '^[A-Z]{2}$'),
  message text not null default '' check (char_length(message) <= 2000),
  consent_to_contact boolean not null check (consent_to_contact),
  privacy_notice_version text not null default '2026-12-31',
  source text not null default 'financial_hub',
  status text not null default 'new'
    check (status in ('new','contacted','qualified','application_started','converted','closed')),
  assigned_to uuid references auth.users(id) on delete set null,
  admin_notes text not null default '' check (char_length(admin_notes) <= 4000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.tikora_financial_interest_lead_events (
  id bigint generated always as identity primary key,
  lead_id uuid not null references public.tikora_financial_interest_leads(id) on delete cascade,
  actor_user_id uuid references auth.users(id) on delete set null,
  event_type text not null,
  previous_status text,
  new_status text,
  created_at timestamptz not null default now()
);

create index if not exists tikora_financial_products_category_idx
  on public.tikora_financial_products(category, availability_status, product_name);
create index if not exists tikora_financial_interest_leads_created_idx
  on public.tikora_financial_interest_leads(created_at desc);
create index if not exists tikora_financial_interest_leads_status_idx
  on public.tikora_financial_interest_leads(status, created_at desc);
create index if not exists tikora_financial_interest_leads_product_idx
  on public.tikora_financial_interest_leads(product_key, created_at desc);
create index if not exists tikora_financial_interest_leads_user_idx
  on public.tikora_financial_interest_leads(user_id, created_at desc);
create unique index if not exists tikora_financial_interest_one_open_lead_per_product
  on public.tikora_financial_interest_leads(user_id, product_key)
  where status in ('new','contacted','qualified','application_started');

insert into public.tikora_financial_products
  (product_key,category,product_name,description,availability_status,product_terms)
values
  ('tap-to-pay','payments','Tap to Pay','Contactless payments through a certified payment provider and supported device.','partner_required','{"requires_certified_provider":true,"requires_supported_device":true}'::jsonb),
  ('bill-payments','bill_payments','Bill Payments','Pay supported Jamaican utility, internet, school and service-provider bills.','partner_required','{"country":"JM","requires_biller_aggregator":true}'::jsonb),
  ('jamaica-mobile-topup','mobile_topup','Jamaica Prepaid Mobile Top-up','Choose a supported local prepaid top-up amount or data plan and pay securely.','partner_required','{"country":"JM","requires_mobile_topup_provider":true}'::jsonb),
  ('motor-insurance','insurance','Motor Insurance','Request a motor insurance quote, add or renew a policy and track policy documents.','partner_required','{"requires_authorized_insurer_or_broker":true}'::jsonb),
  ('accident-medical-coverage','insurance','Accident Medical Coverage','Proposed accident medical reimbursement and accidental death benefit product.','partner_required','{"requires_written_insurer_approval":true,"proposed_jmd_minimum_age":null,"proposed_trn_required":true,"proposed_jamaica_residency":true,"medical_exam_required":null}'::jsonb),
  ('savings-account','savings','Savings Account','Explore partner savings accounts and supported deposit products.','partner_required','{"requires_licensed_deposit_taking_institution":true}'::jsonb),
  ('investment-market','investments','Investment Market','Discover eligible fixed deposits, money-market products, bonds, funds and securities.','partner_required','{"requires_licensed_investment_provider":true,"proposed_minimum_opening_deposit_jmd":1500}'::jsonb),
  ('personal-loan','loans','Personal Loan','Explore eligible secured and unsecured personal lending products.','partner_required','{"requires_authorized_lender":true}'::jsonb),
  ('auto-loan','loans','Auto Loan','Apply for vehicle financing and track the application.','partner_required','{"requires_authorized_lender":true,"document_checklist":["valid identification","driver licence","TRN where required","job letter","last three months payslips","proof of address","vehicle quotation"]}'::jsonb),
  ('mortgage','loans','Mortgage','Explore home purchase, land purchase and construction financing.','partner_required','{"requires_authorized_lender":true}'::jsonb),
  ('credit-card','credit','Credit Card','Compare partner credit cards, apply and track application status.','partner_required','{"requires_issuer_and_credit_underwriting":true}'::jsonb),
  ('bank-accounts','accounts','Chequing and Savings Accounts','Explore partner chequing and savings account applications.','partner_required','{"requires_licensed_deposit_taking_institution":true}'::jsonb),
  ('physical-digital-cards','cards','Physical and Digital Cards','Explore issuer-provided physical and digital payment cards.','partner_required','{"requires_issuer_tokenization_and_card_program":true,"raw_pan_or_cvv_storage":false}'::jsonb),
  ('card-replacement','cards','Card Replacement','Request assistance replacing a damaged, lost, stolen or expired issuer card.','partner_required','{"requires_issuer_replacement_api":true,"reasons":["damaged","lost","stolen","expired"]}'::jsonb),
  ('rewards-points','rewards','TIKORA Rewards','Track and redeem TIKORA reward points under published program rules.','planned','{"points_rules_require_admin_configuration":true}'::jsonb),
  ('refer-earn','rewards','Refer & Earn','Earn points for eligible verified referrals under published anti-fraud rules.','planned','{"reward_amount_requires_admin_configuration":true,"fraud_controls_required":true}'::jsonb),
  ('tikora-loyalty','loyalty','TIKORA Loyalty','Earn status and benefits through a transparent loyalty programme.','planned','{"tiers_and_benefits_require_admin_configuration":true}'::jsonb),
  ('customer-feedback','support','Give Us Your Opinion','Collect customer feedback and product suggestions for TIKORA Financial.','planned','{"customer_contact_consent_required":true}'::jsonb)
on conflict (product_key) do nothing;

alter table public.tikora_financial_products enable row level security;
alter table public.tikora_financial_products force row level security;
alter table public.tikora_financial_interest_leads enable row level security;
alter table public.tikora_financial_interest_leads force row level security;
alter table public.tikora_financial_interest_lead_events enable row level security;
alter table public.tikora_financial_interest_lead_events force row level security;

revoke all on public.tikora_financial_products from public, anon, authenticated;
revoke all on public.tikora_financial_interest_leads from public, anon, authenticated;
revoke all on public.tikora_financial_interest_lead_events from public, anon, authenticated;
grant select on public.tikora_financial_products to anon, authenticated;
grant select on public.tikora_financial_interest_leads to authenticated;
grant insert (user_id,product_key,product_category,product_name,customer_name,email,phone,country_code,message,consent_to_contact,privacy_notice_version,source)
  on public.tikora_financial_interest_leads to authenticated;
grant update (status,assigned_to,admin_notes,updated_at)
  on public.tikora_financial_interest_leads to authenticated;
grant select on public.tikora_financial_interest_lead_events to authenticated;
grant all on public.tikora_financial_products,public.tikora_financial_interest_leads,public.tikora_financial_interest_lead_events to service_role;
grant usage,select on sequence public.tikora_financial_interest_lead_events_id_seq to service_role;

drop policy if exists tikora_financial_products_visible_read on public.tikora_financial_products;
create policy tikora_financial_products_visible_read on public.tikora_financial_products
  for select to anon, authenticated using (customer_visible and availability_status <> 'suspended');

drop policy if exists tikora_financial_products_admin_manage on public.tikora_financial_products;
create policy tikora_financial_products_admin_manage on public.tikora_financial_products
  for all to authenticated using (public.is_tikora_admin()) with check (public.is_tikora_admin());

drop policy if exists tikora_financial_leads_owner_read on public.tikora_financial_interest_leads;
create policy tikora_financial_leads_owner_read on public.tikora_financial_interest_leads
  for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists tikora_financial_leads_admin_read on public.tikora_financial_interest_leads;
create policy tikora_financial_leads_admin_read on public.tikora_financial_interest_leads
  for select to authenticated using (public.is_tikora_admin());

drop policy if exists tikora_financial_leads_owner_insert on public.tikora_financial_interest_leads;
create policy tikora_financial_leads_owner_insert on public.tikora_financial_interest_leads
  for insert to authenticated with check (
    user_id = (select auth.uid())
    and consent_to_contact is true
    and status = 'new'
    and assigned_to is null
    and admin_notes = ''
  );

drop policy if exists tikora_financial_leads_admin_update on public.tikora_financial_interest_leads;
create policy tikora_financial_leads_admin_update on public.tikora_financial_interest_leads
  for update to authenticated using (public.is_tikora_admin()) with check (public.is_tikora_admin());

drop policy if exists tikora_financial_lead_events_admin_read on public.tikora_financial_interest_lead_events;
create policy tikora_financial_lead_events_admin_read on public.tikora_financial_interest_lead_events
  for select to authenticated using (public.is_tikora_admin());

create or replace function public.tikora_financial_touch_interest_lead()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
revoke all on function public.tikora_financial_touch_interest_lead() from public, anon, authenticated;
grant execute on function public.tikora_financial_touch_interest_lead() to service_role;

create or replace function public.tikora_financial_audit_interest_lead()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if old.status is distinct from new.status
     or old.assigned_to is distinct from new.assigned_to
     or old.admin_notes is distinct from new.admin_notes then
    insert into public.tikora_financial_interest_lead_events
      (lead_id,actor_user_id,event_type,previous_status,new_status)
    values
      (new.id,auth.uid(),'admin_update',old.status,new.status);
  end if;
  return new;
end;
$$;
revoke all on function public.tikora_financial_audit_interest_lead() from public, anon, authenticated;
grant execute on function public.tikora_financial_audit_interest_lead() to service_role;

drop trigger if exists tikora_financial_interest_lead_touch on public.tikora_financial_interest_leads;
create trigger tikora_financial_interest_lead_touch
  before update on public.tikora_financial_interest_leads
  for each row execute function public.tikora_financial_touch_interest_lead();

drop trigger if exists tikora_financial_interest_lead_audit on public.tikora_financial_interest_leads;
create trigger tikora_financial_interest_lead_audit
  after update on public.tikora_financial_interest_leads
  for each row execute function public.tikora_financial_audit_interest_lead();

comment on table public.tikora_financial_interest_leads is
  'Customer-submitted product interest enquiries. Contact data is visible only to the submitting user and authorized TIKORA administrators; no TRN, bank credentials, medical records or card data are collected here.';
comment on table public.tikora_financial_interest_lead_events is
  'Audit trail for administrator changes to financial product interest leads.';
comment on table public.tikora_financial_products is
  'TIKORA Financial product catalogue. Partner-required and planned states are not represented as active regulated services.';

do $financial_realtime$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
       where pubname = 'supabase_realtime'
         and schemaname = 'public'
         and tablename = 'tikora_financial_interest_leads'
     ) then
    alter publication supabase_realtime add table public.tikora_financial_interest_leads;
  end if;
end;
$financial_realtime$;

commit;
