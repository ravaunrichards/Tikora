-- Per-merchant administration, routing preferences and activation gates.
-- Directory records are not live payment integrations. Credentials remain server-side.

begin;

alter table public.payment_provider_activation
  drop constraint if exists payment_provider_activation_provider_id_check;

alter table public.payment_provider_activation
  add constraint payment_provider_activation_provider_id_format_check
  check (provider_id ~ '^[a-z0-9][a-z0-9-]{0,119}$');

alter table public.payment_provider_activation
  add column if not exists adapter_available boolean not null default false,
  add column if not exists directory_enabled boolean not null default true,
  add column if not exists directory_updated_at timestamptz,
  add column if not exists directory_updated_by uuid references auth.users(id);

-- Keep the original PayPal and WiPay activation records and values unchanged.
-- Seed missing rows for the full, deduplicated 141-entry directory.
insert into public.payment_provider_activation(provider_id)
values
  ('paypal'),
  ('wipay'),
  ('fac'),
  ('powertranz'),
  ('fygaro'),
  ('ezeepayments'),
  ('handypay'),
  ('amber-pay'),
  ('vendapay'),
  ('lynk'),
  ('inkress'),
  ('ncb-jamaica'),
  ('scotiabank-jamaica'),
  ('jmmb'),
  ('first-global-bank'),
  ('cibc-caribbean'),
  ('stripe'),
  ('adyen'),
  ('checkout-com'),
  ('braintree'),
  ('worldpay'),
  ('authorize-net'),
  ('cybersource'),
  ('fiserv'),
  ('nuvei'),
  ('airwallex'),
  ('bluesnap'),
  ('worldline'),
  ('trust-payments'),
  ('nmi'),
  ('dlocal'),
  ('unlimit'),
  ('mastercard-payment-gateway-services'),
  ('apple-pay'),
  ('google-pay'),
  ('samsung-wallet'),
  ('venmo'),
  ('cash-app-pay'),
  ('skrill'),
  ('neteller'),
  ('paysafe'),
  ('payoneer'),
  ('paysend'),
  ('revolut'),
  ('wise'),
  ('alipay'),
  ('wechat-pay'),
  ('amazon-pay'),
  ('click-to-pay'),
  ('klarna'),
  ('afterpay'),
  ('affirm'),
  ('zip'),
  ('sezzle'),
  ('paypal-pay-later'),
  ('splitit'),
  ('scalapay'),
  ('tabby'),
  ('tamara'),
  ('paddle'),
  ('fastspring'),
  ('gumroad'),
  ('dodo'),
  ('polar'),
  ('lemon-squeezy'),
  ('2checkout'),
  ('recurly'),
  ('chargebee'),
  ('zuora'),
  ('plaid'),
  ('truelayer'),
  ('tink'),
  ('gocardless'),
  ('trustly'),
  ('volt'),
  ('nuapay'),
  ('dwolla'),
  ('ach-payments'),
  ('sepa-direct-debit'),
  ('faster-payments'),
  ('swift-transfers'),
  ('visa'),
  ('mastercard'),
  ('american-express'),
  ('discover'),
  ('diners-club'),
  ('unionpay'),
  ('jcb'),
  ('maestro'),
  ('visa-electron'),
  ('m-pesa'),
  ('mtn-mobile-money'),
  ('airtel-money'),
  ('orange-money'),
  ('gcash'),
  ('maya'),
  ('grabpay'),
  ('dana'),
  ('ovo'),
  ('touch-n-go-ewallet'),
  ('promptpay'),
  ('pix'),
  ('mercado-pago'),
  ('nequi'),
  ('yape'),
  ('zelle'),
  ('coinbase-commerce'),
  ('bitpay'),
  ('coingate'),
  ('nowpayments'),
  ('coinspaid'),
  ('crypto-com-pay'),
  ('binance-pay'),
  ('triple-a'),
  ('coinpayments'),
  ('confirmo'),
  ('square'),
  ('rapyd'),
  ('flutterwave'),
  ('lasco-biz'),
  ('caribpay'),
  ('bluegate'),
  ('global-payments'),
  ('elavon'),
  ('shift4'),
  ('moneris'),
  ('helcim'),
  ('stax'),
  ('finix'),
  ('2c2p'),
  ('paystack'),
  ('ebanx'),
  ('payu'),
  ('razorpay'),
  ('cashfree'),
  ('xendit'),
  ('payfast'),
  ('iyzico'),
  ('paytrail'),
  ('mollie'),
  ('bank-transfer')
on conflict (provider_id) do nothing;

-- The repository contains a real PayPal API adapter. The remaining directory
-- entries require their own provider-specific adapters before checkout use.
update public.payment_provider_activation
set adapter_available = true
where provider_id = 'paypal';

create table if not exists public.payment_provider_admin_events (
  id bigint generated always as identity primary key,
  provider_id text,
  actor_user_id uuid not null references auth.users(id) on delete restrict,
  action text not null check (action in (
    'directory_enabled','directory_disabled',
    'checkout_enabled','checkout_disabled',
    'merchant_preferences_saved'
  )),
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists payment_provider_admin_events_created_idx
  on public.payment_provider_admin_events(created_at desc);
create index if not exists payment_provider_admin_events_provider_created_idx
  on public.payment_provider_admin_events(provider_id,created_at desc);

alter table public.payment_provider_admin_events enable row level security;
alter table public.payment_provider_admin_events force row level security;
revoke all on table public.payment_provider_admin_events from public,anon,authenticated;
grant all on table public.payment_provider_admin_events to service_role;

create or replace function public.admin_portal_list_merchants()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
set row_security = off
as $$
begin
  if not public.tikora_admin_portal_is_owner() then
    raise exception 'Owner authorization required' using errcode = '42501';
  end if;

  return jsonb_build_object(
    'settings', (
      select to_jsonb(s)-'updated_by'
      from public.payment_merchant_settings s
      where id=true
    ),
    'providers', coalesce((
      select jsonb_agg(jsonb_build_object(
        'provider_id',provider_id,
        'enabled',enabled,
        'activation_status',activation_status,
        'credentials_configured',credentials_configured,
        'last_test_status',last_test_status,
        'last_test_at',last_test_at,
        'verified_at',verified_at,
        'updated_at',updated_at,
        'adapter_available',adapter_available,
        'directory_enabled',directory_enabled,
        'directory_updated_at',directory_updated_at
      ) order by provider_id)
      from public.payment_provider_activation
    ),'[]'::jsonb)
  );
end;
$$;

create or replace function public.admin_portal_set_merchant_preferences_v2(
  p_primary text,
  p_backup text,
  p_behavior text,
  p_custom_name text default null
)
returns boolean
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_primary text := nullif(trim(coalesce(p_primary,'')),'');
  v_backup text := nullif(trim(coalesce(p_backup,'')),'');
  v_behavior text := trim(coalesce(p_behavior,''));
  v_custom text := nullif(trim(coalesce(p_custom_name,'')),'');
begin
  if not public.tikora_admin_portal_is_owner() then
    raise exception 'Owner authorization required' using errcode = '42501';
  end if;

  if v_primary is null or (
    v_primary not in ('unselected','custom')
    and not exists(select 1 from public.payment_provider_activation where provider_id=v_primary and directory_enabled)
  ) then
    raise exception 'Select a merchant from the directory or choose Custom';
  end if;

  if v_backup is null or (
    v_backup not in ('none','custom')
    and not exists(select 1 from public.payment_provider_activation where provider_id=v_backup and directory_enabled)
  ) then
    raise exception 'Select a backup merchant from the directory, None or Custom';
  end if;

  if v_backup <> 'none' and v_backup = v_primary then
    raise exception 'Primary and backup merchants must be different';
  end if;

  if v_behavior not in ('customer','default_with_alternatives') then
    raise exception 'Invalid checkout behavior';
  end if;

  if (v_primary='custom' or v_backup='custom') and (v_custom is null or char_length(v_custom) not between 2 and 120) then
    raise exception 'Custom merchant name must be between 2 and 120 characters';
  end if;

  update public.payment_merchant_settings
  set primary_merchant=v_primary,
      backup_merchant=v_backup,
      custom_merchant_name=case when v_primary='custom' or v_backup='custom' then v_custom else null end,
      checkout_behavior=v_behavior,
      updated_at=now(),
      updated_by=auth.uid()
  where id=true;

  insert into public.payment_provider_admin_events(provider_id,actor_user_id,action,details)
  values(null,auth.uid(),'merchant_preferences_saved',jsonb_build_object(
    'primary',v_primary,'backup',v_backup,'checkout_behavior',v_behavior,
    'custom_name_present',(v_custom is not null)
  ));
  return true;
end;
$$;

create or replace function public.admin_portal_set_provider_directory_enabled(
  p_provider_id text,
  p_enabled boolean
)
returns boolean
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
begin
  if not public.tikora_admin_portal_is_owner() then
    raise exception 'Owner authorization required' using errcode = '42501';
  end if;
  if p_provider_id is null or p_enabled is null then
    raise exception 'A provider and directory state are required';
  end if;

  update public.payment_provider_activation
  set directory_enabled=p_enabled,
      directory_updated_at=now(),
      directory_updated_by=auth.uid(),
      updated_at=now()
  where provider_id=p_provider_id;

  if not found then
    raise exception 'Merchant directory entry not found';
  end if;

  insert into public.payment_provider_admin_events(provider_id,actor_user_id,action)
  values(p_provider_id,auth.uid(),case when p_enabled then 'directory_enabled' else 'directory_disabled' end);
  return true;
end;
$$;

create or replace function public.admin_portal_set_provider_checkout_enabled(
  p_provider_id text,
  p_enabled boolean
)
returns boolean
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
begin
  if not public.tikora_admin_portal_is_owner() then
    raise exception 'Owner authorization required' using errcode = '42501';
  end if;
  if p_provider_id is null or p_enabled is null then
    raise exception 'A provider and checkout activation state are required';
  end if;

  if p_enabled and not exists(
    select 1
    from public.payment_provider_activation
    where provider_id=p_provider_id
      and adapter_available
      and credentials_configured
      and activation_status='verified'
      and last_test_status='passed'
      and verified_at is not null
  ) then
    raise exception 'Checkout activation is blocked until this provider has an implemented adapter, server-side credentials, verification and a passed payment test';
  end if;

  update public.payment_provider_activation
  set enabled=p_enabled, updated_at=now()
  where provider_id=p_provider_id;

  if not found then
    raise exception 'Merchant directory entry not found';
  end if;

  insert into public.payment_provider_admin_events(provider_id,actor_user_id,action)
  values(p_provider_id,auth.uid(),case when p_enabled then 'checkout_enabled' else 'checkout_disabled' end);
  return true;
end;
$$;

revoke all on function public.admin_portal_list_merchants() from public,anon;
revoke all on function public.admin_portal_set_merchant_preferences_v2(text,text,text,text) from public,anon;
revoke all on function public.admin_portal_set_provider_directory_enabled(text,boolean) from public,anon;
revoke all on function public.admin_portal_set_provider_checkout_enabled(text,boolean) from public,anon;

grant execute on function public.admin_portal_list_merchants() to authenticated;
grant execute on function public.admin_portal_set_merchant_preferences_v2(text,text,text,text) to authenticated;
grant execute on function public.admin_portal_set_provider_directory_enabled(text,boolean) to authenticated;
grant execute on function public.admin_portal_set_provider_checkout_enabled(text,boolean) to authenticated;

commit;
