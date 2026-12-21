-- Phase 14: Marketplace, social commerce and advertising.
-- Payment amounts are calculated from locked database rows, never trusted from clients.
-- PayPal checkout is separate from Tikora's coin-wallet top-up ledger.

create table if not exists public.marketplace_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  slug text not null unique,
  description text not null default '',
  sort_order integer not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

insert into public.marketplace_categories(name,slug,sort_order) values
 ('Fashion','fashion',10),('Beauty','beauty',20),('Electronics','electronics',30),
 ('Home & Living','home-living',40),('Food & Beverage','food-beverage',50),
 ('Digital Goods','digital-goods',60),('Other','other',100)
on conflict (slug) do nothing;

create table if not exists public.marketplace_seller_profiles (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  store_name text not null,
  store_slug text not null unique,
  bio text not null default '',
  logo_path text,
  banner_path text,
  paypal_merchant_id text,
  paypal_email text,
  verification_status text not null default 'pending' check (verification_status in ('pending','verified','rejected','suspended')),
  account_status text not null default 'pending' check (account_status in ('pending','active','suspended','closed')),
  reviewed_by uuid references public.profiles(id),
  reviewed_at timestamptz,
  review_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (store_slug ~ '^[a-z0-9][a-z0-9-]{2,39}$')
);

create table if not exists public.marketplace_products (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references public.marketplace_seller_profiles(user_id) on delete restrict,
  category_id uuid references public.marketplace_categories(id),
  title text not null check (char_length(title) between 3 and 120),
  description text not null default '' check (char_length(description) <= 10000),
  sku text,
  price numeric(12,2) not null check (price > 0),
  currency_code text not null default 'USD' check (currency_code ~ '^[A-Z]{3}$'),
  stock_quantity integer not null default 0 check (stock_quantity >= 0),
  reserved_quantity integer not null default 0 check (reserved_quantity >= 0 and reserved_quantity <= stock_quantity),
  status text not null default 'draft' check (status in ('draft','active','paused','archived','rejected')),
  moderation_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (seller_id, sku)
);

create table if not exists public.marketplace_product_media (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.marketplace_products(id) on delete cascade,
  seller_id uuid not null references public.marketplace_seller_profiles(user_id) on delete cascade,
  storage_path text not null,
  media_type text not null check (media_type in ('image','video')),
  mime_type text not null,
  size_bytes bigint not null check (size_bytes > 0 and size_bytes <= 52428800),
  alt_text text not null default '',
  position smallint not null default 0 check (position between 0 and 20),
  created_at timestamptz not null default now(),
  unique(product_id, storage_path)
);

create table if not exists public.marketplace_cart_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  product_id uuid not null references public.marketplace_products(id) on delete cascade,
  quantity integer not null check (quantity between 1 and 99),
  created_at timestamptz not null default now(),
  referral_code text,
  updated_at timestamptz not null default now(),
  unique(user_id, product_id)
);

create table if not exists public.marketplace_orders (
  id uuid primary key default gen_random_uuid(),
  buyer_id uuid not null references public.profiles(id) on delete restrict,
  idempotency_key uuid not null,
  subtotal numeric(12,2) not null check (subtotal >= 0),
  shipping_amount numeric(12,2) not null default 0 check (shipping_amount >= 0),
  tax_amount numeric(12,2) not null default 0 check (tax_amount >= 0),
  total_amount numeric(12,2) not null check (total_amount > 0),
  currency_code text not null check (currency_code ~ '^[A-Z]{3}$'),
  status text not null default 'pending_payment' check (status in ('pending_payment','paid','processing','shipped','delivered','cancelled','partially_refunded','refunded','disputed')),
  affiliate_partnership_id uuid,
  payment_provider text not null default 'paypal' check (payment_provider in ('paypal')),
  payment_environment text not null default 'live' check (payment_environment in ('live','sandbox')),
  provider_order_id text unique,
  provider_capture_id text unique,
  shipping_address jsonb not null default '{}'::jsonb,
  reserved_until timestamptz not null default (now() + interval '20 minutes'),
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(buyer_id,idempotency_key)
);

create table if not exists public.marketplace_order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.marketplace_orders(id) on delete restrict,
  product_id uuid references public.marketplace_products(id) on delete set null,
  seller_id uuid not null references public.marketplace_seller_profiles(user_id) on delete restrict,
  title_snapshot text not null,
  sku_snapshot text,
  unit_price numeric(12,2) not null check (unit_price > 0),
  quantity integer not null check (quantity > 0),
  line_total numeric(12,2) not null check (line_total > 0),
  currency_code text not null check (currency_code ~ '^[A-Z]{3}$'),
  fulfillment_status text not null default 'unfulfilled' check (fulfillment_status in ('unfulfilled','processing','shipped','delivered','cancelled')),
  tracking_number text,
  tracking_url text,
  shipped_at timestamptz,
  delivered_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.marketplace_payment_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null default 'paypal',
  payment_environment text not null check (payment_environment in ('live','sandbox')),
  provider_event_id text not null,
  event_type text not null,
  order_id uuid references public.marketplace_orders(id),
  payload_sha256 text not null check (payload_sha256 ~ '^[a-f0-9]{64}$'),
  processing_status text not null default 'received' check (processing_status in ('received','processing','processed','ignored','failed')),
  received_at timestamptz not null default now(),
  processed_at timestamptz,
  failure_code text,
  unique(provider,payment_environment,provider_event_id)
);

create table if not exists public.marketplace_refunds (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.marketplace_orders(id) on delete restrict,
  buyer_id uuid not null references public.profiles(id) on delete restrict,
  requested_amount numeric(12,2) not null check (requested_amount > 0),
  currency_code text not null check (currency_code ~ '^[A-Z]{3}$'),
  reason text not null check (char_length(reason) between 3 and 2000),
  status text not null default 'requested' check (status in ('requested','approved','rejected','processing','completed','failed')),
  provider_refund_id text unique,
  reviewed_by uuid references public.profiles(id),
  reviewed_at timestamptz,
  review_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.marketplace_disputes (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.marketplace_orders(id) on delete restrict,
  provider_case_id text not null unique,
  status text not null default 'open' check (status in ('open','under_review','won','lost','resolved','closed')),
  reason text,
  amount numeric(12,2),
  currency_code text,
  provider_payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.marketplace_seller_settlements (
  id uuid primary key default gen_random_uuid(),
  order_item_id uuid not null unique references public.marketplace_order_items(id) on delete restrict,
  seller_id uuid not null references public.marketplace_seller_profiles(user_id) on delete restrict,
  gross_amount numeric(12,2) not null check (gross_amount >= 0),
  platform_fee numeric(12,2) not null default 0 check (platform_fee >= 0),
  affiliate_commission numeric(12,2) not null default 0 check (affiliate_commission >= 0),
  net_amount numeric(12,2) not null check (net_amount >= 0),
  currency_code text not null check (currency_code ~ '^[A-Z]{3}$'),
  status text not null default 'pending' check (status in ('pending','eligible','processing','paid','held','reversed')),
  provider_payout_id text,
  paid_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.marketplace_affiliate_partnerships (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references public.marketplace_seller_profiles(user_id) on delete cascade,
  creator_id uuid not null references public.profiles(id) on delete cascade,
  commission_bps integer not null default 500 check (commission_bps between 0 and 5000),
  referral_code text not null unique,
  status text not null default 'pending' check (status in ('pending','active','rejected','paused','ended')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(seller_id,creator_id)
);

alter table public.marketplace_orders add constraint marketplace_orders_affiliate_partnership_id_fkey foreign key (affiliate_partnership_id) references public.marketplace_affiliate_partnerships(id);
create unique index if not exists marketplace_seller_settlements_provider_payout_unique on public.marketplace_seller_settlements(provider_payout_id) where provider_payout_id is not null;

create table if not exists public.marketplace_affiliate_commissions (
  id uuid primary key default gen_random_uuid(),
  partnership_id uuid not null references public.marketplace_affiliate_partnerships(id) on delete restrict,
  order_item_id uuid not null unique references public.marketplace_order_items(id) on delete restrict,
  creator_id uuid not null references public.profiles(id) on delete restrict,
  amount numeric(12,2) not null check (amount >= 0),
  currency_code text not null check (currency_code ~ '^[A-Z]{3}$'),
  status text not null default 'pending' check (status in ('pending','eligible','paid','reversed')),
  created_at timestamptz not null default now()
);

create table if not exists public.marketplace_content_product_tags (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references public.profiles(id) on delete cascade,
  product_id uuid not null references public.marketplace_products(id) on delete cascade,
  content_type text not null check (content_type in ('post','live_room')),
  content_id uuid not null,
  promotion_type text not null default 'organic' check (promotion_type in ('organic','affiliate','paid')),
  disclosure_label text not null default 'Product',
  created_at timestamptz not null default now(),
  unique(content_type,content_id,product_id)
);

create table if not exists public.marketplace_advertiser_accounts (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  business_name text not null,
  website_url text,
  verification_status text not null default 'pending' check (verification_status in ('pending','verified','rejected','suspended')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.marketplace_ad_campaigns (
  id uuid primary key default gen_random_uuid(),
  advertiser_id uuid not null references public.marketplace_advertiser_accounts(user_id) on delete restrict,
  name text not null check (char_length(name) between 3 and 120),
  objective text not null check (objective in ('reach','traffic','engagement','sales')),
  daily_budget numeric(12,2) not null check (daily_budget > 0),
  billing_model text not null default 'cpm' check (billing_model in ('cpm','cpc')),
  bid_amount numeric(12,2) not null default 0.01 check (bid_amount > 0),
  total_budget numeric(12,2) not null check (total_budget >= daily_budget),
  currency_code text not null default 'USD' check (currency_code ~ '^[A-Z]{3}$'),
  targeting jsonb not null default '{}'::jsonb,
  status text not null default 'draft' check (status in ('draft','pending_review','approved','active','paused','rejected','completed')),
  starts_at timestamptz,
  ends_at timestamptz,
  spend_amount numeric(12,2) not null default 0 check (spend_amount >= 0),
  reviewed_by uuid references public.profiles(id),
  reviewed_at timestamptz,
  review_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.marketplace_ad_creatives (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.marketplace_ad_campaigns(id) on delete cascade,
  advertiser_id uuid not null references public.marketplace_advertiser_accounts(user_id) on delete cascade,
  headline text not null check (char_length(headline) between 3 and 100),
  body text not null default '' check (char_length(body) <= 2000),
  destination_url text,
  media_path text,
  creative_type text not null default 'image' check (creative_type in ('image','video','product')),
  disclosure_label text not null default 'Sponsored',
  created_at timestamptz not null default now()
);

create table if not exists public.marketplace_ad_events (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.marketplace_ad_campaigns(id) on delete cascade,
  creative_id uuid references public.marketplace_ad_creatives(id) on delete set null,
  event_type text not null check (event_type in ('impression','click','conversion')),
  viewer_id uuid references public.profiles(id) on delete set null,
  event_key uuid not null,
  charged_amount numeric(12,4) not null default 0 check (charged_amount >= 0),
  created_at timestamptz not null default now(),
  unique(event_key)
);

create index if not exists marketplace_products_discovery_idx on public.marketplace_products(status,category_id,created_at desc);
create index if not exists marketplace_products_seller_idx on public.marketplace_products(seller_id,status);
create index if not exists marketplace_cart_user_idx on public.marketplace_cart_items(user_id);
create index if not exists marketplace_orders_buyer_idx on public.marketplace_orders(buyer_id,created_at desc);
create index if not exists marketplace_order_items_seller_idx on public.marketplace_order_items(seller_id,created_at desc);
create index if not exists marketplace_refunds_order_idx on public.marketplace_refunds(order_id,status);
create index if not exists marketplace_ads_delivery_idx on public.marketplace_ad_campaigns(status,starts_at,ends_at);

alter table public.marketplace_categories enable row level security;
alter table public.marketplace_seller_profiles enable row level security;
alter table public.marketplace_products enable row level security;
alter table public.marketplace_product_media enable row level security;
alter table public.marketplace_cart_items enable row level security;
alter table public.marketplace_orders enable row level security;
alter table public.marketplace_order_items enable row level security;
alter table public.marketplace_payment_events enable row level security;
alter table public.marketplace_refunds enable row level security;
alter table public.marketplace_disputes enable row level security;
alter table public.marketplace_seller_settlements enable row level security;
alter table public.marketplace_affiliate_partnerships enable row level security;
alter table public.marketplace_affiliate_commissions enable row level security;
alter table public.marketplace_content_product_tags enable row level security;
alter table public.marketplace_advertiser_accounts enable row level security;
alter table public.marketplace_ad_campaigns enable row level security;
alter table public.marketplace_ad_creatives enable row level security;
alter table public.marketplace_ad_events enable row level security;

create policy marketplace_categories_public_read on public.marketplace_categories for select to anon,authenticated using (active);
create policy marketplace_sellers_public_read on public.marketplace_seller_profiles for select to anon,authenticated using (account_status='active' and verification_status='verified' or user_id=(select auth.uid()) or public.is_tikora_admin());
create policy marketplace_products_public_read on public.marketplace_products for select to anon,authenticated using (
  status='active' and exists(select 1 from public.marketplace_seller_profiles s where s.user_id=seller_id and s.account_status='active' and s.verification_status='verified')
  or seller_id=(select auth.uid()) or public.is_tikora_admin()
);
create policy marketplace_media_public_read on public.marketplace_product_media for select to anon,authenticated using (
  exists(select 1 from public.marketplace_products p where p.id=product_id and p.status='active')
  or seller_id=(select auth.uid()) or public.is_tikora_admin()
);
create policy marketplace_cart_owner_read on public.marketplace_cart_items for select to authenticated using (user_id=(select auth.uid()));

create or replace function public.marketplace_is_order_seller(p_order_id uuid)
returns boolean language sql stable security definer set search_path=public,pg_temp as $
 select exists(select 1 from public.marketplace_order_items i where i.order_id=p_order_id and i.seller_id=auth.uid());
$;
revoke all on function public.marketplace_is_order_seller(uuid) from public,anon;
grant execute on function public.marketplace_is_order_seller(uuid) to authenticated;

create policy marketplace_orders_participant_read on public.marketplace_orders for select to authenticated using (
  buyer_id=(select auth.uid()) or public.marketplace_is_order_seller(id) or public.is_tikora_admin()
);
create policy marketplace_order_items_participant_read on public.marketplace_order_items for select to authenticated using (
  exists(select 1 from public.marketplace_orders o where o.id=order_id and o.buyer_id=(select auth.uid()))
  or seller_id=(select auth.uid()) or public.is_tikora_admin()
);
create policy marketplace_refunds_participant_read on public.marketplace_refunds for select to authenticated using (
  buyer_id=(select auth.uid()) or exists(select 1 from public.marketplace_order_items i where i.order_id=order_id and i.seller_id=(select auth.uid())) or public.is_tikora_admin()
);
create policy marketplace_disputes_participant_read on public.marketplace_disputes for select to authenticated using (
  exists(select 1 from public.marketplace_orders o where o.id=order_id and o.buyer_id=(select auth.uid()))
  or exists(select 1 from public.marketplace_order_items i where i.order_id=order_id and i.seller_id=(select auth.uid())) or public.is_tikora_admin()
);
create policy marketplace_settlements_seller_read on public.marketplace_seller_settlements for select to authenticated using (seller_id=(select auth.uid()) or public.is_tikora_admin());
create policy marketplace_affiliates_participant_read on public.marketplace_affiliate_partnerships for select to authenticated using (seller_id=(select auth.uid()) or creator_id=(select auth.uid()) or public.is_tikora_admin());
create policy marketplace_commissions_creator_seller_read on public.marketplace_affiliate_commissions for select to authenticated using (
  creator_id=(select auth.uid()) or exists(select 1 from public.marketplace_affiliate_partnerships p where p.id=partnership_id and p.seller_id=(select auth.uid())) or public.is_tikora_admin()
);
create policy marketplace_product_tags_public_read on public.marketplace_content_product_tags for select to anon,authenticated using (true);
create policy marketplace_advertiser_owner_read on public.marketplace_advertiser_accounts for select to authenticated using (user_id=(select auth.uid()) or public.is_tikora_admin());
create policy marketplace_campaign_owner_read on public.marketplace_ad_campaigns for select to authenticated using (advertiser_id=(select auth.uid()) or public.is_tikora_admin());
create policy marketplace_creative_owner_read on public.marketplace_ad_creatives for select to authenticated using (advertiser_id=(select auth.uid()) or public.is_tikora_admin());
create policy marketplace_ad_events_admin_read on public.marketplace_ad_events for select to authenticated using (public.is_tikora_admin());

grant select on public.marketplace_categories,public.marketplace_seller_profiles,public.marketplace_products,public.marketplace_product_media,public.marketplace_content_product_tags to anon,authenticated;
grant select on public.marketplace_cart_items,public.marketplace_orders,public.marketplace_order_items,public.marketplace_refunds,public.marketplace_disputes,public.marketplace_seller_settlements,public.marketplace_affiliate_partnerships,public.marketplace_affiliate_commissions,public.marketplace_advertiser_accounts,public.marketplace_ad_campaigns,public.marketplace_ad_creatives,public.marketplace_ad_events to authenticated;
grant all on public.marketplace_categories,public.marketplace_seller_profiles,public.marketplace_products,public.marketplace_product_media,public.marketplace_cart_items,public.marketplace_orders,public.marketplace_order_items,public.marketplace_payment_events,public.marketplace_refunds,public.marketplace_disputes,public.marketplace_seller_settlements,public.marketplace_affiliate_partnerships,public.marketplace_affiliate_commissions,public.marketplace_content_product_tags,public.marketplace_advertiser_accounts,public.marketplace_ad_campaigns,public.marketplace_ad_creatives,public.marketplace_ad_events to service_role;

create or replace function public.marketplace_upsert_seller_profile(p_store_name text,p_store_slug text,p_bio text default '')
returns public.marketplace_seller_profiles language plpgsql security definer set search_path=public,pg_temp as $$
declare v_user uuid:=auth.uid(); v_row public.marketplace_seller_profiles;
begin
 if v_user is null then raise exception 'Authentication required'; end if;
 if length(trim(p_store_name)) not between 2 and 80 or p_store_slug !~ '^[a-z0-9][a-z0-9-]{2,39}$' then raise exception 'Store name or URL is invalid'; end if;
 insert into public.marketplace_seller_profiles(user_id,store_name,store_slug,bio)
 values(v_user,trim(p_store_name),p_store_slug,left(coalesce(p_bio,''),2000))
 on conflict(user_id) do update set store_name=excluded.store_name,store_slug=excluded.store_slug,bio=excluded.bio,updated_at=now()
 returning * into v_row;
 return v_row;
end; $$;

create or replace function public.marketplace_save_product(p_product_id uuid,p_category_id uuid,p_title text,p_description text,p_price numeric,p_currency_code text,p_stock integer,p_sku text default null,p_status text default 'draft')
returns uuid language plpgsql security definer set search_path=public,pg_temp as $$
declare v_user uuid:=auth.uid(); v_id uuid;
begin
 if v_user is null then raise exception 'Authentication required'; end if;
 if not exists(select 1 from public.marketplace_seller_profiles s where s.user_id=v_user and s.account_status='active' and s.verification_status='verified') then raise exception 'An approved, verified seller account is required to publish products'; end if;
 if p_title is null or length(trim(p_title)) not between 3 and 120 or p_price is null or p_price<=0 or p_price>9999999999.99 or p_stock<0 or p_stock>10000000 or p_currency_code !~ '^[A-Z]{3}$' then raise exception 'Product details are invalid'; end if;
 if p_status not in ('draft','active','paused') then raise exception 'Invalid product status'; end if;
 if p_category_id is not null and not exists(select 1 from public.marketplace_categories where id=p_category_id and active) then raise exception 'Category is unavailable'; end if;
 if p_product_id is null then
  insert into public.marketplace_products(seller_id,category_id,title,description,price,currency_code,stock_quantity,sku,status)
  values(v_user,p_category_id,trim(p_title),left(coalesce(p_description,''),10000),p_price,p_currency_code,p_stock,nullif(trim(coalesce(p_sku,'')),''),p_status)
  returning id into v_id;
 else
  update public.marketplace_products set category_id=p_category_id,title=trim(p_title),description=left(coalesce(p_description,''),10000),price=p_price,currency_code=p_currency_code,stock_quantity=p_stock,sku=nullif(trim(coalesce(p_sku,'')),''),status=p_status,updated_at=now()
  where id=p_product_id and seller_id=v_user returning id into v_id;
  if v_id is null then raise exception 'Product not found or not owned by seller'; end if;
 end if;
 return v_id;
end; $$;

create or replace function public.marketplace_add_to_cart(p_product_id uuid,p_quantity integer,p_referral_code text default null)
returns void language plpgsql security definer set search_path=public,pg_temp as $
declare v_user uuid:=auth.uid(); v_product public.marketplace_products;
begin
 if v_user is null then raise exception 'Authentication required'; end if;
 if p_quantity<1 or p_quantity>99 then raise exception 'Quantity must be between 1 and 99'; end if;
 select * into v_product from public.marketplace_products where id=p_product_id for update;
 if not found or v_product.status<>'active' then raise exception 'Product is unavailable'; end if;
 if v_product.seller_id=v_user then raise exception 'You cannot purchase your own listing'; end if;
 if not exists(select 1 from public.marketplace_seller_profiles s where s.user_id=v_product.seller_id and s.account_status='active' and s.verification_status='verified') then raise exception 'Seller is not eligible for orders'; end if;
 insert into public.marketplace_cart_items(user_id,product_id,quantity,referral_code) values(v_user,p_product_id,p_quantity,nullif(upper(trim(coalesce(p_referral_code,''))),''))
 on conflict(user_id,product_id) do update set quantity=least(99,public.marketplace_cart_items.quantity+excluded.quantity),referral_code=coalesce(excluded.referral_code,public.marketplace_cart_items.referral_code),updated_at=now();
end; $$;

create or replace function public.marketplace_create_order(p_request_id uuid,p_shipping_address jsonb default '{}'::jsonb)
returns public.marketplace_orders language plpgsql security definer set search_path=public,pg_temp as $$
declare v_user uuid:=auth.uid(); v_order public.marketplace_orders; v_currency text; v_subtotal numeric(12,2); v_item record; v_available integer; v_referral text; v_affiliate uuid;
begin
 if v_user is null then raise exception 'Authentication required'; end if;
 if p_request_id is null then raise exception 'An idempotency key is required'; end if;
 if jsonb_typeof(coalesce(p_shipping_address,'{}'::jsonb))<>'object' or octet_length(coalesce(p_shipping_address,'{}'::jsonb)::text)>8000 then raise exception 'Shipping details are invalid'; end if;
 select * into v_order from public.marketplace_orders where buyer_id=v_user and idempotency_key=p_request_id;
 if found then return v_order; end if;
 if not exists(select 1 from public.marketplace_cart_items where user_id=v_user) then raise exception 'Your cart is empty'; end if;
 select min(p.currency_code),sum(p.price*c.quantity)::numeric(12,2) into v_currency,v_subtotal
 from public.marketplace_cart_items c join public.marketplace_products p on p.id=c.product_id where c.user_id=v_user;
 if exists(select 1 from public.marketplace_cart_items c join public.marketplace_products p on p.id=c.product_id where c.user_id=v_user and p.currency_code<>v_currency) then raise exception 'Your cart contains multiple currencies. Check out each currency separately'; end if;
 if v_subtotal is null or v_subtotal<=0 then raise exception 'Cart total is invalid'; end if;
 select count(distinct referral_code),min(referral_code) into v_available,v_referral from public.marketplace_cart_items where user_id=v_user and referral_code is not null;
 if v_available>1 then raise exception 'Remove conflicting affiliate codes before checkout'; end if;
 if v_referral is not null then
  select id into v_affiliate from public.marketplace_affiliate_partnerships where referral_code=v_referral and status='active';
  if v_affiliate is null then raise exception 'Affiliate code is invalid or inactive'; end if;
 end if;
 insert into public.marketplace_orders(buyer_id,idempotency_key,subtotal,total_amount,currency_code,shipping_address,affiliate_partnership_id)
 values(v_user,p_request_id,v_subtotal,v_subtotal,v_currency,p_shipping_address,v_affiliate) returning * into v_order;
 for v_item in
  select c.product_id,c.quantity,p.seller_id,p.title,p.sku,p.price,p.currency_code
  from public.marketplace_cart_items c join public.marketplace_products p on p.id=c.product_id
  where c.user_id=v_user order by p.id
 loop
  select stock_quantity-reserved_quantity into v_available from public.marketplace_products where id=v_item.product_id and status='active' for update;
  if v_available is null or v_available<v_item.quantity then raise exception 'Insufficient stock for %',v_item.title; end if;
  update public.marketplace_products set reserved_quantity=reserved_quantity+v_item.quantity,updated_at=now() where id=v_item.product_id;
  insert into public.marketplace_order_items(order_id,product_id,seller_id,title_snapshot,sku_snapshot,unit_price,quantity,line_total,currency_code)
  values(v_order.id,v_item.product_id,v_item.seller_id,v_item.title,v_item.sku,v_item.price,v_item.quantity,v_item.price*v_item.quantity,v_item.currency_code);
 end loop;
 delete from public.marketplace_cart_items where user_id=v_user;
 return v_order;
end; $$;

create or replace function public.marketplace_set_provider_order(p_order_id uuid,p_provider_order_id text)
returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 if not exists(select 1 from public.marketplace_orders where id=p_order_id and buyer_id=auth.uid() and status='pending_payment' and reserved_until>now()) then raise exception 'Order is not payable'; end if;
 if p_provider_order_id !~ '^[A-Z0-9-]{8,80}$' then raise exception 'Invalid provider order reference'; end if;
 update public.marketplace_orders set provider_order_id=p_provider_order_id,updated_at=now() where id=p_order_id and (provider_order_id is null or provider_order_id=p_provider_order_id);
 if not found then raise exception 'Order already has a different PayPal checkout reference'; end if;
end; $$;

create or replace function public.marketplace_capture_order(p_order_id uuid,p_provider_order_id text,p_capture_id text,p_amount numeric,p_currency_code text)
returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare v_order public.marketplace_orders; v_item record; v_commission numeric(12,2); v_partnership public.marketplace_affiliate_partnerships;
begin
 select * into v_order from public.marketplace_orders where id=p_order_id for update;
 if not found then raise exception 'Order not found'; end if;
 if v_order.status='paid' then
  if v_order.provider_capture_id=p_capture_id then return; end if;
  raise exception 'Order was already captured with another payment reference';
 end if;
 if v_order.status<>'pending_payment' or v_order.reserved_until<=now() then raise exception 'Order reservation expired or is not payable'; end if;
 if v_order.provider_order_id is distinct from p_provider_order_id or p_amount is distinct from v_order.total_amount or p_currency_code is distinct from v_order.currency_code or p_capture_id is null then raise exception 'Verified payment does not match order';
 end if;
 update public.marketplace_orders set status='paid',provider_capture_id=p_capture_id,paid_at=now(),updated_at=now() where id=p_order_id;
 for v_item in select * from public.marketplace_order_items where order_id=p_order_id loop
  update public.marketplace_products set stock_quantity=stock_quantity-v_item.quantity,reserved_quantity=greatest(0,reserved_quantity-v_item.quantity),updated_at=now() where id=v_item.product_id;
  v_commission:=0;
  if v_order.affiliate_partnership_id is not null then
    select * into v_partnership from public.marketplace_affiliate_partnerships where id=v_order.affiliate_partnership_id and seller_id=v_item.seller_id and status='active';
    if found then v_commission:=round(v_item.line_total*v_partnership.commission_bps/10000.0,2); end if;
  end if;
  insert into public.marketplace_seller_settlements(order_item_id,seller_id,gross_amount,platform_fee,affiliate_commission,net_amount,currency_code)
  values(v_item.id,v_item.seller_id,v_item.line_total,0,v_commission,v_item.line_total-v_commission,v_item.currency_code) on conflict(order_item_id) do nothing;
  if v_commission>0 then insert into public.marketplace_affiliate_commissions(partnership_id,order_item_id,creator_id,amount,currency_code) values(v_partnership.id,v_item.id,v_partnership.creator_id,v_commission,v_item.currency_code) on conflict(order_item_id) do nothing; end if;
 end loop;
end; $$;

create or replace function public.marketplace_request_refund(p_order_id uuid,p_amount numeric,p_reason text)
returns uuid language plpgsql security definer set search_path=public,pg_temp as $$
declare v_order public.marketplace_orders; v_refund uuid; v_refunded numeric;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 select * into v_order from public.marketplace_orders where id=p_order_id and buyer_id=auth.uid() for update;
 if not found or v_order.status not in ('paid','processing','shipped','delivered','partially_refunded') then raise exception 'Order is not eligible for a refund request'; end if;
 if p_amount is null or p_amount<=0 or p_amount>v_order.total_amount then raise exception 'Refund amount is invalid'; end if;
 select coalesce(sum(requested_amount),0) into v_refunded from public.marketplace_refunds where order_id=p_order_id and status in ('requested','approved','processing','completed');
 if v_refunded+p_amount>v_order.total_amount then raise exception 'Refund requests exceed the paid order amount'; end if;
 insert into public.marketplace_refunds(order_id,buyer_id,requested_amount,currency_code,reason) values(p_order_id,auth.uid(),p_amount,v_order.currency_code,left(trim(p_reason),2000)) returning id into v_refund;
 update public.marketplace_seller_settlements set status='held' where order_item_id in (select id from public.marketplace_order_items where order_id=p_order_id) and status in ('pending','eligible');
 return v_refund;
end; $$;

create or replace function public.marketplace_upsert_advertiser(p_business_name text,p_website_url text default null)
returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 if length(trim(p_business_name)) not between 2 and 100 then raise exception 'Business name is invalid'; end if;
 if p_website_url is not null and p_website_url !~ '^https://[^[:space:]]+$' then raise exception 'Website must use HTTPS'; end if;
 insert into public.marketplace_advertiser_accounts(user_id,business_name,website_url) values(auth.uid(),trim(p_business_name),p_website_url)
 on conflict(user_id) do update set business_name=excluded.business_name,website_url=excluded.website_url,updated_at=now();
end; $$;

create or replace function public.marketplace_submit_ad_campaign(p_campaign_id uuid,p_name text,p_objective text,p_daily_budget numeric,p_total_budget numeric,p_currency_code text,p_billing_model text,p_bid_amount numeric,p_targeting jsonb default '{}'::jsonb,p_starts_at timestamptz default null,p_ends_at timestamptz default null)
returns uuid language plpgsql security definer set search_path=public,pg_temp as $$
declare v_id uuid; v_advertiser public.marketplace_advertiser_accounts;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 select * into v_advertiser from public.marketplace_advertiser_accounts where user_id=auth.uid();
 if not found or v_advertiser.verification_status<>'verified' then raise exception 'A verified advertiser account is required'; end if;
 if p_daily_budget<=0 or p_total_budget<p_daily_budget or p_bid_amount<=0 or p_currency_code !~ '^[A-Z]{3}
 if p_starts_at is not null and p_ends_at is not null and p_ends_at<=p_starts_at then raise exception 'Campaign end must follow its start'; end if;
 if jsonb_typeof(coalesce(p_targeting,'{}'::jsonb))<>'object' or octet_length(coalesce(p_targeting,'{}'::jsonb)::text)>4000 then raise exception 'Targeting options are invalid'; end if;
 if exists(select 1 from jsonb_object_keys(coalesce(p_targeting,'{}'::jsonb)) as keys(key_name) where key_name not in ('region','language','age_min')) then raise exception 'Only region, language and minimum age targeting are permitted'; end if;
 if coalesce((p_targeting->>'age_min')::integer,18)<18 then raise exception 'Advertising targeting is restricted to adults aged 18 or older'; end if;
 if p_campaign_id is null then
  insert into public.marketplace_ad_campaigns(advertiser_id,name,objective,daily_budget,billing_model,bid_amount,total_budget,currency_code,targeting,starts_at,ends_at,status)
  values(auth.uid(),trim(p_name),p_objective,p_daily_budget,p_billing_model,p_bid_amount,p_total_budget,p_currency_code,p_targeting,p_starts_at,p_ends_at,'pending_review') returning id into v_id;
 else
  update public.marketplace_ad_campaigns set name=trim(p_name),objective=p_objective,daily_budget=p_daily_budget,billing_model=p_billing_model,bid_amount=p_bid_amount,total_budget=p_total_budget,currency_code=p_currency_code,targeting=p_targeting,starts_at=p_starts_at,ends_at=p_ends_at,status='pending_review',updated_at=now()
  where id=p_campaign_id and advertiser_id=auth.uid() and status in ('draft','rejected','paused') returning id into v_id;
  if v_id is null then raise exception 'Campaign cannot be updated'; end if;
 end if;
 return v_id;
end; $$;

create or replace function public.marketplace_admin_review_seller(p_seller_id uuid,p_account_status text,p_verification_status text,p_note text default '')
returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
 perform public.require_tikora_admin();
 if p_account_status not in ('active','suspended','closed') or p_verification_status not in ('verified','rejected','suspended') then raise exception 'Invalid seller decision'; end if;
 update public.marketplace_seller_profiles set account_status=p_account_status,verification_status=p_verification_status,reviewed_by=auth.uid(),reviewed_at=now(),review_note=left(coalesce(p_note,''),2000),updated_at=now() where user_id=p_seller_id;
 if not found then raise exception 'Seller not found'; end if;
 insert into public.tikora_admin_audit_log(action,target_user_id,details) values('marketplace_seller_review',p_seller_id,jsonb_build_object('account_status',p_account_status,'verification_status',p_verification_status,'note',left(coalesce(p_note,''),500)));
end; $$;

create or replace function public.marketplace_admin_review_campaign(p_campaign_id uuid,p_status text,p_note text default '')
returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
 perform public.require_tikora_admin();
 if p_status not in ('approved','rejected','paused') then raise exception 'Invalid campaign decision'; end if;
 update public.marketplace_ad_campaigns set status=case when p_status='approved' then 'approved' else p_status end,reviewed_by=auth.uid(),reviewed_at=now(),review_note=left(coalesce(p_note,''),2000),updated_at=now() where id=p_campaign_id and status in ('pending_review','approved','active','paused');
 if not found then raise exception 'Campaign not found or not reviewable'; end if;
 insert into public.tikora_admin_audit_log(action,details) values('marketplace_ad_campaign_review',jsonb_build_object('campaign_id',p_campaign_id,'status',p_status,'note',left(coalesce(p_note,''),500)));
end; $$;

create or replace function public.marketplace_admin_review_refund(p_refund_id uuid,p_status text,p_note text default '')
returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
 perform public.require_tikora_admin();
 if p_status not in ('approved','rejected') then raise exception 'Invalid refund decision'; end if;
 update public.marketplace_refunds set status=p_status,reviewed_by=auth.uid(),reviewed_at=now(),review_note=left(coalesce(p_note,''),2000),updated_at=now() where id=p_refund_id and status='requested';
 if not found then raise exception 'Refund request not found or already reviewed'; end if;
 if p_status='rejected' and not exists(select 1 from public.marketplace_refunds r where r.order_id=(select order_id from public.marketplace_refunds where id=p_refund_id) and r.status in ('requested','approved','processing')) and not exists(select 1 from public.marketplace_disputes d where d.order_id=(select order_id from public.marketplace_refunds where id=p_refund_id) and d.status in ('open','under_review')) then
  update public.marketplace_seller_settlements set status='pending' where order_item_id in (select i.id from public.marketplace_order_items i join public.marketplace_refunds r on r.order_id=i.order_id where r.id=p_refund_id) and status='held';
 end if;
 insert into public.tikora_admin_audit_log(action,details) values('marketplace_refund_review',jsonb_build_object('refund_id',p_refund_id,'status',p_status));
end; $$;

create or replace function public.marketplace_admin_settlement_paid(p_settlement_id uuid,p_provider_payout_id text)
returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
 perform public.require_tikora_admin();
 if p_provider_payout_id is null or length(trim(p_provider_payout_id))<4 then raise exception 'External payout reference is required'; end if;
 update public.marketplace_seller_settlements set status='paid',provider_payout_id=trim(p_provider_payout_id),paid_at=now() where id=p_settlement_id and status in ('pending','eligible');
 if not found then raise exception 'Settlement not payable'; end if;
 insert into public.tikora_admin_audit_log(action,details) values('marketplace_seller_settlement_paid',jsonb_build_object('settlement_id',p_settlement_id,'provider_reference',trim(p_provider_payout_id)));
end; $$;

create or replace function public.marketplace_admin_record_dispute(p_order_id uuid,p_provider_case_id text,p_status text,p_reason text default null,p_amount numeric default null,p_currency_code text default null,p_payload jsonb default '{}'::jsonb)
returns uuid language plpgsql security definer set search_path=public,pg_temp as $$
declare v_id uuid;
begin
 perform public.require_tikora_admin();
 insert into public.marketplace_disputes(order_id,provider_case_id,status,reason,amount,currency_code,provider_payload)
 values(p_order_id,p_provider_case_id,p_status,p_reason,p_amount,p_currency_code,coalesce(p_payload,'{}'::jsonb))
 on conflict(provider_case_id) do update set status=excluded.status,reason=excluded.reason,amount=excluded.amount,currency_code=excluded.currency_code,provider_payload=excluded.provider_payload,updated_at=now()
 returning id into v_id;
 update public.marketplace_orders set status='disputed',updated_at=now() where id=p_order_id and status not in ('refunded','cancelled');
 update public.marketplace_seller_settlements set status='held' where order_item_id in (select id from public.marketplace_order_items where order_id=p_order_id) and status in ('pending','eligible');
 return v_id;
end; $$;

create or replace function public.marketplace_expire_order_reservations()
returns integer language plpgsql security definer set search_path=public,pg_temp as $$
declare v_order record; v_item record; v_count integer:=0;
begin
 if coalesce(current_setting('request.jwt.claim.role',true),'')<>'service_role' then raise exception 'Service role required'; end if;
 for v_order in select id from public.marketplace_orders where status='pending_payment' and reserved_until<=now() for update skip locked loop
  for v_item in select product_id,quantity from public.marketplace_order_items where order_id=v_order.id loop
   update public.marketplace_products set reserved_quantity=greatest(0,reserved_quantity-v_item.quantity),updated_at=now() where id=v_item.product_id;
  end loop;
  update public.marketplace_orders set status='cancelled',updated_at=now() where id=v_order.id;
  v_count:=v_count+1;
 end loop;
 return v_count;
end; $$;

revoke all on function public.marketplace_upsert_seller_profile(text,text,text) from public,anon;
revoke all on function public.marketplace_save_product(uuid,uuid,text,text,numeric,text,integer,text,text) from public,anon;
revoke all on function public.marketplace_add_to_cart(uuid,integer,text) from public,anon;
revoke all on function public.marketplace_create_order(uuid,jsonb) from public,anon;
revoke all on function public.marketplace_set_provider_order(uuid,text) from public,anon;
revoke all on function public.marketplace_capture_order(uuid,text,text,numeric,text) from public,anon,authenticated;
revoke all on function public.marketplace_request_refund(uuid,numeric,text) from public,anon;
revoke all on function public.marketplace_upsert_advertiser(text,text) from public,anon;
revoke all on function public.marketplace_submit_ad_campaign(uuid,text,text,numeric,numeric,text,text,numeric,jsonb,timestamptz,timestamptz) from public,anon;
revoke all on function public.marketplace_admin_review_seller(uuid,text,text,text) from public,anon;
revoke all on function public.marketplace_admin_review_campaign(uuid,text,text) from public,anon;
revoke all on function public.marketplace_admin_review_refund(uuid,text,text) from public,anon;
revoke all on function public.marketplace_admin_settlement_paid(uuid,text) from public,anon;
revoke all on function public.marketplace_admin_record_dispute(uuid,text,text,text,numeric,text,jsonb) from public,anon;
revoke all on function public.marketplace_expire_order_reservations() from public,anon,authenticated;
grant execute on function public.marketplace_upsert_seller_profile(text,text,text),public.marketplace_save_product(uuid,uuid,text,text,numeric,text,integer,text,text),public.marketplace_add_to_cart(uuid,integer,text),public.marketplace_create_order(uuid,jsonb),public.marketplace_set_provider_order(uuid,text),public.marketplace_request_refund(uuid,numeric,text),public.marketplace_upsert_advertiser(text,text),public.marketplace_submit_ad_campaign(uuid,text,text,numeric,numeric,text,text,numeric,jsonb,timestamptz,timestamptz) to authenticated;
grant execute on function public.marketplace_capture_order(uuid,text,text,numeric,text),public.marketplace_expire_order_reservations() to service_role;
grant execute on function public.marketplace_admin_review_seller(uuid,text,text,text),public.marketplace_admin_review_campaign(uuid,text,text),public.marketplace_admin_review_refund(uuid,text,text),public.marketplace_admin_settlement_paid(uuid,text),public.marketplace_admin_record_dispute(uuid,text,text,text,numeric,text,jsonb) to authenticated;


-- Seller-controlled media remains in a private bucket; signed URLs are generated only after RLS checks.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('tikora-marketplace-media','tikora-marketplace-media',false,52428800,array['image/jpeg','image/png','image/webp','image/avif','video/mp4','video/webm'])
on conflict(id) do update set public=false,file_size_limit=52428800,allowed_mime_types=excluded.allowed_mime_types;

create policy marketplace_media_upload_verified_seller on storage.objects for insert to authenticated
with check (bucket_id='tikora-marketplace-media' and (storage.foldername(name))[1]=(select auth.uid())::text
 and exists(select 1 from public.marketplace_seller_profiles s where s.user_id=(select auth.uid()) and s.account_status='active' and s.verification_status='verified'));
create policy marketplace_media_owner_or_published_read on storage.objects for select to anon,authenticated
using (bucket_id='tikora-marketplace-media' and (
 (storage.foldername(name))[1]=(select auth.uid())::text
 or exists(select 1 from public.marketplace_product_media m join public.marketplace_products p on p.id=m.product_id where m.storage_path=name and p.status='active')
 or public.is_tikora_admin()
));
create policy marketplace_media_owner_delete on storage.objects for delete to authenticated
using (bucket_id='tikora-marketplace-media' and (storage.foldername(name))[1]=(select auth.uid())::text);

create policy marketplace_product_media_public_read on public.marketplace_product_media for select to anon,authenticated using (exists(select 1 from public.marketplace_products p where p.id=product_id and p.status='active') or seller_id=(select auth.uid()) or public.is_tikora_admin());
create policy marketplace_product_media_seller_insert on public.marketplace_product_media for insert to authenticated
with check (seller_id=(select auth.uid()) and exists(select 1 from public.marketplace_products p where p.id=product_id and p.seller_id=(select auth.uid())));
create policy marketplace_product_media_seller_delete on public.marketplace_product_media for delete to authenticated
using (seller_id=(select auth.uid()) or public.is_tikora_admin());
grant insert,delete on public.marketplace_product_media to authenticated;

create or replace function public.marketplace_set_seller_payout_email(p_paypal_email text)
returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 if p_paypal_email !~* '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then raise exception 'Enter a valid PayPal email address'; end if;
 update public.marketplace_seller_profiles set paypal_email=lower(trim(p_paypal_email)),updated_at=now() where user_id=auth.uid();
 if not found then raise exception 'Create a seller profile first'; end if;
end; $$;

create or replace function public.marketplace_create_affiliate_partnership(p_seller_id uuid,p_referral_code text,p_commission_bps integer default 500)
returns uuid language plpgsql security definer set search_path=public,pg_temp as $$
declare v_id uuid;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 if p_seller_id=auth.uid() or p_commission_bps not between 0 and 5000 or p_referral_code !~ '^[A-Z0-9-]{4,24}$' then raise exception 'Affiliate partnership details are invalid'; end if;
 if not exists(select 1 from public.marketplace_seller_profiles where user_id=p_seller_id and account_status='active' and verification_status='verified') then raise exception 'Seller is not eligible for affiliate partnerships'; end if;
 insert into public.marketplace_affiliate_partnerships(seller_id,creator_id,commission_bps,referral_code)
 values(p_seller_id,auth.uid(),p_commission_bps,p_referral_code)
 on conflict(seller_id,creator_id) do update set commission_bps=excluded.commission_bps,referral_code=excluded.referral_code,status='pending',updated_at=now()
 returning id into v_id;
 return v_id;
end; $$;

create or replace function public.marketplace_admin_review_affiliate(p_partnership_id uuid,p_status text)
returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
 perform public.require_tikora_admin();
 if p_status not in ('active','rejected','paused','ended') then raise exception 'Invalid affiliate decision'; end if;
 update public.marketplace_affiliate_partnerships set status=p_status,updated_at=now() where id=p_partnership_id and status in ('pending','active','paused');
 if not found then raise exception 'Affiliate partnership not found'; end if;
 insert into public.tikora_admin_audit_log(action,details) values('marketplace_affiliate_review',jsonb_build_object('partnership_id',p_partnership_id,'status',p_status));
end; $$;

create or replace function public.marketplace_tag_product(p_product_id uuid,p_content_type text,p_content_id uuid,p_promotion_type text default 'organic')
returns uuid language plpgsql security definer set search_path=public,pg_temp as $$
declare v_id uuid; v_disclosure text;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 if p_content_type='post' then
  if not exists(select 1 from public.posts where id=p_content_id and author_id=auth.uid()) then raise exception 'You can only tag products in your own posts'; end if;
 elsif p_content_type='live_room' then
  if not exists(select 1 from public.live_rooms where id=p_content_id and host_id=auth.uid()) then raise exception 'You can only tag products in your own LIVE room'; end if;
 else raise exception 'Unsupported content type'; end if;
 if not exists(select 1 from public.marketplace_products where id=p_product_id and status='active') then raise exception 'Product is unavailable'; end if;
 if p_promotion_type not in ('organic','affiliate','paid') then raise exception 'Invalid promotion type'; end if;
 if p_promotion_type='affiliate' and not exists(select 1 from public.marketplace_affiliate_partnerships a join public.marketplace_products p on p.seller_id=a.seller_id where a.creator_id=auth.uid() and a.status='active' and p.id=p_product_id) then raise exception 'An active affiliate partnership is required'; end if;
 v_disclosure:=case when p_promotion_type='paid' then 'Paid promotion' when p_promotion_type='affiliate' then 'Affiliate link' else 'Product' end;
 insert into public.marketplace_content_product_tags(creator_id,product_id,content_type,content_id,promotion_type,disclosure_label)
 values(auth.uid(),p_product_id,p_content_type,p_content_id,p_promotion_type,v_disclosure)
 on conflict(content_type,content_id,product_id) do update set promotion_type=excluded.promotion_type,disclosure_label=excluded.disclosure_label
 returning id into v_id;
 return v_id;
end; $$;

create or replace function public.marketplace_seller_update_fulfillment(p_order_item_id uuid,p_status text,p_tracking_number text default null,p_tracking_url text default null)
returns void language plpgsql security definer set search_path=public,pg_temp as $
declare v_order_id uuid; v_current text;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 if p_status not in ('processing','shipped','delivered') then raise exception 'Invalid fulfillment status'; end if;
 if p_tracking_url is not null and p_tracking_url !~ '^https://[^[:space:]]+

create or replace function public.marketplace_cancel_order(p_order_id uuid)
returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare v_order public.marketplace_orders; v_item record;
begin
 select * into v_order from public.marketplace_orders where id=p_order_id and buyer_id=auth.uid() for update;
 if not found or v_order.status<>'pending_payment' then raise exception 'Only unpaid orders can be cancelled by the buyer'; end if;
 for v_item in select product_id,quantity from public.marketplace_order_items where order_id=p_order_id loop
  update public.marketplace_products set reserved_quantity=greatest(0,reserved_quantity-v_item.quantity),updated_at=now() where id=v_item.product_id;
 end loop;
 update public.marketplace_orders set status='cancelled',updated_at=now() where id=p_order_id;
end; $$;

create or replace function public.marketplace_create_ad_creative(p_campaign_id uuid,p_headline text,p_body text,p_destination_url text,p_media_path text,p_creative_type text default 'image')
returns uuid language plpgsql security definer set search_path=public,pg_temp as $$
declare v_id uuid;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 if p_headline is null or length(trim(p_headline)) not between 3 and 100 or p_creative_type not in ('image','video','product') then raise exception 'Ad creative is invalid'; end if;
 if p_destination_url is not null and p_destination_url !~ '^https://[^[:space:]]+$' then raise exception 'Destination URL must use HTTPS'; end if;
 insert into public.marketplace_ad_creatives(campaign_id,advertiser_id,headline,body,destination_url,media_path,creative_type)
 select p_campaign_id,auth.uid(),trim(p_headline),left(coalesce(p_body,''),2000),p_destination_url,p_media_path,p_creative_type
 where exists(select 1 from public.marketplace_ad_campaigns c where c.id=p_campaign_id and c.advertiser_id=auth.uid() and c.status in ('draft','pending_review'))
 returning id into v_id;
 if v_id is null then raise exception 'Campaign not found or not editable'; end if;
 return v_id;
end; $$;

create or replace function public.marketplace_record_ad_event(p_campaign_id uuid,p_creative_id uuid,p_event_type text,p_event_key uuid,p_viewer_id uuid)
returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare v_inserted integer; v_campaign public.marketplace_ad_campaigns; v_charge numeric(12,2):=0; v_daily_spend numeric(12,2);
begin
 if coalesce(current_setting('request.jwt.claim.role',true),'')<>'service_role' then raise exception 'Service role required'; end if;
 if p_event_type not in ('impression','click','conversion') or p_event_key is null then raise exception 'Invalid ad event'; end if;
 select * into v_campaign from public.marketplace_ad_campaigns where id=p_campaign_id for update;
 if not found or v_campaign.status<>'active' or (v_campaign.starts_at is not null and v_campaign.starts_at>now()) or (v_campaign.ends_at is not null and v_campaign.ends_at<=now()) then raise exception 'Campaign is not delivering'; end if;
 if p_creative_id is not null and not exists(select 1 from public.marketplace_ad_creatives where id=p_creative_id and campaign_id=p_campaign_id) then raise exception 'Creative does not belong to campaign'; end if;
 if p_viewer_id is not null and (select count(*) from public.marketplace_ad_events where viewer_id=p_viewer_id and created_at>now()-interval '1 minute')>=20 then raise exception 'Ad event rate limit exceeded'; end if;
 if p_event_type='impression' and p_viewer_id is not null and exists(select 1 from public.marketplace_ad_events where viewer_id=p_viewer_id and creative_id=p_creative_id and event_type='impression' and created_at>now()-interval '24 hours') then return; end if;
 if v_campaign.billing_model='cpc' and p_event_type='click' then v_charge:=v_campaign.bid_amount;
 elsif v_campaign.billing_model='cpm' and p_event_type='impression' then v_charge:=round(v_campaign.bid_amount/1000.0,2);
 end if;
 select coalesce(sum(charged_amount),0) into v_daily_spend from public.marketplace_ad_events where campaign_id=p_campaign_id and created_at>=date_trunc('day',now());
 if v_campaign.spend_amount+v_charge>v_campaign.total_budget or v_daily_spend+v_charge>v_campaign.daily_budget then raise exception 'Campaign budget limit reached'; end if;
 insert into public.marketplace_ad_events(campaign_id,creative_id,event_type,event_key,charged_amount,viewer_id)
 values(p_campaign_id,p_creative_id,p_event_type,p_event_key,v_charge,p_viewer_id) on conflict(event_key) do nothing;
 get diagnostics v_inserted = row_count;
 if v_inserted=1 then update public.marketplace_ad_campaigns set spend_amount=spend_amount+v_charge,updated_at=now() where id=p_campaign_id; end if;
end; $$;

create or replace function public.marketplace_get_sponsored_ads(p_region text default null,p_language text default null,p_limit integer default 3)
returns table(creative_id uuid,campaign_id uuid,headline text,body text,destination_url text,media_path text,disclosure_label text)
language plpgsql stable security definer set search_path=public,pg_temp as $$
begin
 if auth.uid() is null then return; end if;
 return query
 select cr.id,c.id,cr.headline,cr.body,cr.destination_url,cr.media_path,cr.disclosure_label
 from public.marketplace_ad_creatives cr
 join public.marketplace_ad_campaigns c on c.id=cr.campaign_id
 join public.marketplace_advertiser_accounts a on a.user_id=c.advertiser_id
 where c.status='active' and a.verification_status='verified'
 and exists(select 1 from public.live_ranking_age_verification av where av.user_id=auth.uid() and av.is_eligible=true)
 and (c.starts_at is null or c.starts_at<=now()) and (c.ends_at is null or c.ends_at>now())
 and c.spend_amount<c.total_budget
 and (c.targeting->>'region' is null or c.targeting->>'region'=p_region)
 and (c.targeting->>'language' is null or c.targeting->>'language'=p_language)
 order by c.created_at desc
 limit greatest(1,least(coalesce(p_limit,3),10));
end; $$;

create or replace function public.marketplace_get_campaign_analytics(p_campaign_id uuid)
returns table(impressions bigint,clicks bigint,conversions bigint,spend numeric)
language plpgsql stable security definer set search_path=public,pg_temp as $$
begin
 if auth.uid() is null or not exists(select 1 from public.marketplace_ad_campaigns c where c.id=p_campaign_id and (c.advertiser_id=auth.uid() or public.is_tikora_admin())) then raise exception 'Campaign access denied'; end if;
 return query select count(*) filter(where e.event_type='impression'),count(*) filter(where e.event_type='click'),count(*) filter(where e.event_type='conversion'),coalesce(sum(e.charged_amount),0)
 from public.marketplace_ad_events e where e.campaign_id=p_campaign_id;
end; $$;

create or replace function public.marketplace_admin_activate_campaign(p_campaign_id uuid)
returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
 perform public.require_tikora_admin();
 update public.marketplace_ad_campaigns set status='active',updated_at=now() where id=p_campaign_id and status='approved';
 if not found then raise exception 'Only an approved campaign can be activated'; end if;
end; $$;

revoke all on function public.marketplace_set_seller_payout_email(text) from public,anon;
revoke all on function public.marketplace_create_affiliate_partnership(uuid,text,integer) from public,anon;
revoke all on function public.marketplace_admin_review_affiliate(uuid,text) from public,anon;
revoke all on function public.marketplace_tag_product(uuid,text,uuid,text) from public,anon;
revoke all on function public.marketplace_seller_update_fulfillment(uuid,text,text,text) from public,anon;
revoke all on function public.marketplace_cancel_order(uuid) from public,anon;
revoke all on function public.marketplace_create_ad_creative(uuid,text,text,text,text,text) from public,anon;
revoke all on function public.marketplace_record_ad_event(uuid,uuid,text,uuid,uuid) from public,anon,authenticated;
revoke all on function public.marketplace_get_sponsored_ads(text,text,integer) from public,anon;
revoke all on function public.marketplace_get_campaign_analytics(uuid) from public,anon;
revoke all on function public.marketplace_admin_activate_campaign(uuid) from public,anon;
grant execute on function public.marketplace_set_seller_payout_email(text),public.marketplace_create_affiliate_partnership(uuid,text,integer),public.marketplace_tag_product(uuid,text,uuid,text),public.marketplace_seller_update_fulfillment(uuid,text,text,text),public.marketplace_cancel_order(uuid),public.marketplace_create_ad_creative(uuid,text,text,text,text,text) to authenticated;
grant execute on function public.marketplace_admin_review_affiliate(uuid,text),public.marketplace_admin_activate_campaign(uuid) to authenticated;
grant execute on function public.marketplace_record_ad_event(uuid,uuid,text,uuid,uuid) to service_role;
grant execute on function public.marketplace_get_sponsored_ads(text,text,integer),public.marketplace_get_campaign_analytics(uuid) to authenticated;


create or replace function public.marketplace_admin_review_advertiser(p_advertiser_id uuid,p_status text,p_note text default '')
returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
 perform public.require_tikora_admin();
 if p_status not in ('verified','rejected','suspended') then raise exception 'Invalid advertiser decision'; end if;
 update public.marketplace_advertiser_accounts set verification_status=p_status,updated_at=now() where user_id=p_advertiser_id;
 if not found then raise exception 'Advertiser not found'; end if;
 insert into public.tikora_admin_audit_log(action,target_user_id,details) values('marketplace_advertiser_review',p_advertiser_id,jsonb_build_object('status',p_status,'note',left(coalesce(p_note,''),500)));
end; $$;
revoke all on function public.marketplace_admin_review_advertiser(uuid,text,text) from public,anon;
grant execute on function public.marketplace_admin_review_advertiser(uuid,text,text) to authenticated;
 or p_objective not in ('reach','traffic','engagement','sales') or p_billing_model not in ('cpm','cpc') then raise exception 'Campaign budget, bid or objective is invalid'; end if;
 if p_starts_at is not null and p_ends_at is not null and p_ends_at<=p_starts_at then raise exception 'Campaign end must follow its start'; end if;
 if jsonb_typeof(coalesce(p_targeting,'{}'::jsonb))<>'object' or octet_length(coalesce(p_targeting,'{}'::jsonb)::text)>4000 then raise exception 'Targeting options are invalid'; end if;
 if exists(select 1 from jsonb_object_keys(coalesce(p_targeting,'{}'::jsonb)) k where k not in ('region','language','age_min')) then raise exception 'Only region, language and minimum age targeting are permitted'; end if;
 if coalesce((p_targeting->>'age_min')::integer,18)<18 then raise exception 'Advertising targeting is restricted to adults aged 18 or older'; end if;
 if p_campaign_id is null then
  insert into public.marketplace_ad_campaigns(advertiser_id,name,objective,daily_budget,total_budget,currency_code,targeting,starts_at,ends_at,status)
  values(auth.uid(),trim(p_name),p_objective,p_daily_budget,p_total_budget,p_currency_code,p_targeting,p_starts_at,p_ends_at,'pending_review') returning id into v_id;
 else
  update public.marketplace_ad_campaigns set name=trim(p_name),objective=p_objective,daily_budget=p_daily_budget,total_budget=p_total_budget,currency_code=p_currency_code,targeting=p_targeting,starts_at=p_starts_at,ends_at=p_ends_at,status='pending_review',updated_at=now()
  where id=p_campaign_id and advertiser_id=auth.uid() and status in ('draft','rejected','paused') returning id into v_id;
  if v_id is null then raise exception 'Campaign cannot be updated'; end if;
 end if;
 return v_id;
end; $$;

create or replace function public.marketplace_admin_review_seller(p_seller_id uuid,p_account_status text,p_verification_status text,p_note text default '')
returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
 perform public.require_tikora_admin();
 if p_account_status not in ('active','suspended','closed') or p_verification_status not in ('verified','rejected','suspended') then raise exception 'Invalid seller decision'; end if;
 update public.marketplace_seller_profiles set account_status=p_account_status,verification_status=p_verification_status,reviewed_by=auth.uid(),reviewed_at=now(),review_note=left(coalesce(p_note,''),2000),updated_at=now() where user_id=p_seller_id;
 if not found then raise exception 'Seller not found'; end if;
 insert into public.tikora_admin_audit_log(action,target_user_id,details) values('marketplace_seller_review',p_seller_id,jsonb_build_object('account_status',p_account_status,'verification_status',p_verification_status,'note',left(coalesce(p_note,''),500)));
end; $$;

create or replace function public.marketplace_admin_review_campaign(p_campaign_id uuid,p_status text,p_note text default '')
returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
 perform public.require_tikora_admin();
 if p_status not in ('approved','rejected','paused') then raise exception 'Invalid campaign decision'; end if;
 update public.marketplace_ad_campaigns set status=case when p_status='approved' then 'approved' else p_status end,reviewed_by=auth.uid(),reviewed_at=now(),review_note=left(coalesce(p_note,''),2000),updated_at=now() where id=p_campaign_id and status in ('pending_review','approved','active','paused');
 if not found then raise exception 'Campaign not found or not reviewable'; end if;
 insert into public.tikora_admin_audit_log(action,details) values('marketplace_ad_campaign_review',jsonb_build_object('campaign_id',p_campaign_id,'status',p_status,'note',left(coalesce(p_note,''),500)));
end; $$;

create or replace function public.marketplace_admin_review_refund(p_refund_id uuid,p_status text,p_note text default '')
returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
 perform public.require_tikora_admin();
 if p_status not in ('approved','rejected') then raise exception 'Invalid refund decision'; end if;
 update public.marketplace_refunds set status=p_status,reviewed_by=auth.uid(),reviewed_at=now(),review_note=left(coalesce(p_note,''),2000),updated_at=now() where id=p_refund_id and status='requested';
 if not found then raise exception 'Refund request not found or already reviewed'; end if;
 insert into public.tikora_admin_audit_log(action,details) values('marketplace_refund_review',jsonb_build_object('refund_id',p_refund_id,'status',p_status));
end; $$;

create or replace function public.marketplace_admin_settlement_paid(p_settlement_id uuid,p_provider_payout_id text)
returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
 perform public.require_tikora_admin();
 if p_provider_payout_id is null or length(trim(p_provider_payout_id))<4 then raise exception 'External payout reference is required'; end if;
 update public.marketplace_seller_settlements set status='paid',provider_payout_id=trim(p_provider_payout_id),paid_at=now() where id=p_settlement_id and status in ('pending','eligible');
 if not found then raise exception 'Settlement not payable'; end if;
 insert into public.tikora_admin_audit_log(action,details) values('marketplace_seller_settlement_paid',jsonb_build_object('settlement_id',p_settlement_id,'provider_reference',trim(p_provider_payout_id)));
end; $$;

create or replace function public.marketplace_admin_record_dispute(p_order_id uuid,p_provider_case_id text,p_status text,p_reason text default null,p_amount numeric default null,p_currency_code text default null,p_payload jsonb default '{}'::jsonb)
returns uuid language plpgsql security definer set search_path=public,pg_temp as $$
declare v_id uuid;
begin
 perform public.require_tikora_admin();
 insert into public.marketplace_disputes(order_id,provider_case_id,status,reason,amount,currency_code,provider_payload)
 values(p_order_id,p_provider_case_id,p_status,p_reason,p_amount,p_currency_code,coalesce(p_payload,'{}'::jsonb))
 on conflict(provider_case_id) do update set status=excluded.status,reason=excluded.reason,amount=excluded.amount,currency_code=excluded.currency_code,provider_payload=excluded.provider_payload,updated_at=now()
 returning id into v_id;
 update public.marketplace_orders set status='disputed',updated_at=now() where id=p_order_id and status not in ('refunded','cancelled');
 return v_id;
end; $$;

create or replace function public.marketplace_expire_order_reservations()
returns integer language plpgsql security definer set search_path=public,pg_temp as $$
declare v_order record; v_item record; v_count integer:=0;
begin
 if coalesce(current_setting('request.jwt.claim.role',true),'')<>'service_role' then raise exception 'Service role required'; end if;
 for v_order in select id from public.marketplace_orders where status='pending_payment' and reserved_until<=now() for update skip locked loop
  for v_item in select product_id,quantity from public.marketplace_order_items where order_id=v_order.id loop
   update public.marketplace_products set reserved_quantity=greatest(0,reserved_quantity-v_item.quantity),updated_at=now() where id=v_item.product_id;
  end loop;
  update public.marketplace_orders set status='cancelled',updated_at=now() where id=v_order.id;
  v_count:=v_count+1;
 end loop;
 return v_count;
end; $$;

revoke all on function public.marketplace_upsert_seller_profile(text,text,text) from public,anon;
revoke all on function public.marketplace_save_product(uuid,uuid,text,text,numeric,text,integer,text,text) from public,anon;
revoke all on function public.marketplace_add_to_cart(uuid,integer,text) from public,anon;
revoke all on function public.marketplace_create_order(uuid,jsonb) from public,anon;
revoke all on function public.marketplace_set_provider_order(uuid,text) from public,anon;
revoke all on function public.marketplace_capture_order(uuid,text,text,numeric,text) from public,anon,authenticated;
revoke all on function public.marketplace_request_refund(uuid,numeric,text) from public,anon;
revoke all on function public.marketplace_upsert_advertiser(text,text) from public,anon;
revoke all on function public.marketplace_submit_ad_campaign(uuid,text,text,numeric,numeric,text,jsonb,timestamptz,timestamptz) from public,anon;
revoke all on function public.marketplace_admin_review_seller(uuid,text,text,text) from public,anon;
revoke all on function public.marketplace_admin_review_campaign(uuid,text,text) from public,anon;
revoke all on function public.marketplace_admin_review_refund(uuid,text,text) from public,anon;
revoke all on function public.marketplace_admin_settlement_paid(uuid,text) from public,anon;
revoke all on function public.marketplace_admin_record_dispute(uuid,text,text,text,numeric,text,jsonb) from public,anon;
revoke all on function public.marketplace_expire_order_reservations() from public,anon,authenticated;
grant execute on function public.marketplace_upsert_seller_profile(text,text,text),public.marketplace_save_product(uuid,uuid,text,text,numeric,text,integer,text,text),public.marketplace_add_to_cart(uuid,integer,text),public.marketplace_create_order(uuid,jsonb),public.marketplace_set_provider_order(uuid,text),public.marketplace_request_refund(uuid,numeric,text),public.marketplace_upsert_advertiser(text,text),public.marketplace_submit_ad_campaign(uuid,text,text,numeric,numeric,text,jsonb,timestamptz,timestamptz) to authenticated;
grant execute on function public.marketplace_capture_order(uuid,text,text,numeric,text),public.marketplace_expire_order_reservations() to service_role;
grant execute on function public.marketplace_admin_review_seller(uuid,text,text,text),public.marketplace_admin_review_campaign(uuid,text,text),public.marketplace_admin_review_refund(uuid,text,text),public.marketplace_admin_settlement_paid(uuid,text),public.marketplace_admin_record_dispute(uuid,text,text,text,numeric,text,jsonb) to authenticated;


-- Seller-controlled media remains in a private bucket; signed URLs are generated only after RLS checks.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('tikora-marketplace-media','tikora-marketplace-media',false,52428800,array['image/jpeg','image/png','image/webp','image/avif','video/mp4','video/webm'])
on conflict(id) do update set public=false,file_size_limit=52428800,allowed_mime_types=excluded.allowed_mime_types;

create policy marketplace_media_upload_verified_seller on storage.objects for insert to authenticated
with check (bucket_id='tikora-marketplace-media' and (storage.foldername(name))[1]=(select auth.uid())::text
 and exists(select 1 from public.marketplace_seller_profiles s where s.user_id=(select auth.uid()) and s.account_status='active' and s.verification_status='verified'));
create policy marketplace_media_owner_or_published_read on storage.objects for select to anon,authenticated
using (bucket_id='tikora-marketplace-media' and (
 (storage.foldername(name))[1]=(select auth.uid())::text
 or exists(select 1 from public.marketplace_product_media m join public.marketplace_products p on p.id=m.product_id where m.storage_path=name and p.status='active')
 or public.is_tikora_admin()
));
create policy marketplace_media_owner_delete on storage.objects for delete to authenticated
using (bucket_id='tikora-marketplace-media' and (storage.foldername(name))[1]=(select auth.uid())::text);

create policy marketplace_product_media_public_read on public.marketplace_product_media for select to anon,authenticated using (exists(select 1 from public.marketplace_products p where p.id=product_id and p.status='active') or seller_id=(select auth.uid()) or public.is_tikora_admin());
create policy marketplace_product_media_seller_insert on public.marketplace_product_media for insert to authenticated
with check (seller_id=(select auth.uid()) and exists(select 1 from public.marketplace_products p where p.id=product_id and p.seller_id=(select auth.uid())));
create policy marketplace_product_media_seller_delete on public.marketplace_product_media for delete to authenticated
using (seller_id=(select auth.uid()) or public.is_tikora_admin());
grant insert,delete on public.marketplace_product_media to authenticated;

create or replace function public.marketplace_set_seller_payout_email(p_paypal_email text)
returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 if p_paypal_email !~* '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then raise exception 'Enter a valid PayPal email address'; end if;
 update public.marketplace_seller_profiles set paypal_email=lower(trim(p_paypal_email)),updated_at=now() where user_id=auth.uid();
 if not found then raise exception 'Create a seller profile first'; end if;
end; $$;

create or replace function public.marketplace_create_affiliate_partnership(p_seller_id uuid,p_referral_code text,p_commission_bps integer default 500)
returns uuid language plpgsql security definer set search_path=public,pg_temp as $$
declare v_id uuid;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 if p_seller_id=auth.uid() or p_commission_bps not between 0 and 5000 or p_referral_code !~ '^[A-Z0-9-]{4,24}$' then raise exception 'Affiliate partnership details are invalid'; end if;
 if not exists(select 1 from public.marketplace_seller_profiles where user_id=p_seller_id and account_status='active' and verification_status='verified') then raise exception 'Seller is not eligible for affiliate partnerships'; end if;
 insert into public.marketplace_affiliate_partnerships(seller_id,creator_id,commission_bps,referral_code)
 values(p_seller_id,auth.uid(),p_commission_bps,p_referral_code)
 on conflict(seller_id,creator_id) do update set commission_bps=excluded.commission_bps,referral_code=excluded.referral_code,status='pending',updated_at=now()
 returning id into v_id;
 return v_id;
end; $$;

create or replace function public.marketplace_admin_review_affiliate(p_partnership_id uuid,p_status text)
returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
 perform public.require_tikora_admin();
 if p_status not in ('active','rejected','paused','ended') then raise exception 'Invalid affiliate decision'; end if;
 update public.marketplace_affiliate_partnerships set status=p_status,updated_at=now() where id=p_partnership_id and status in ('pending','active','paused');
 if not found then raise exception 'Affiliate partnership not found'; end if;
 insert into public.tikora_admin_audit_log(action,details) values('marketplace_affiliate_review',jsonb_build_object('partnership_id',p_partnership_id,'status',p_status));
end; $$;

create or replace function public.marketplace_tag_product(p_product_id uuid,p_content_type text,p_content_id uuid,p_promotion_type text default 'organic')
returns uuid language plpgsql security definer set search_path=public,pg_temp as $$
declare v_id uuid; v_disclosure text;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 if p_content_type='post' then
  if not exists(select 1 from public.posts where id=p_content_id and author_id=auth.uid()) then raise exception 'You can only tag products in your own posts'; end if;
 elsif p_content_type='live_room' then
  if not exists(select 1 from public.live_rooms where id=p_content_id and host_id=auth.uid()) then raise exception 'You can only tag products in your own LIVE room'; end if;
 else raise exception 'Unsupported content type'; end if;
 if not exists(select 1 from public.marketplace_products where id=p_product_id and status='active') then raise exception 'Product is unavailable'; end if;
 if p_promotion_type not in ('organic','affiliate','paid') then raise exception 'Invalid promotion type'; end if;
 if p_promotion_type='affiliate' and not exists(select 1 from public.marketplace_affiliate_partnerships a join public.marketplace_products p on p.seller_id=a.seller_id where a.creator_id=auth.uid() and a.status='active' and p.id=p_product_id) then raise exception 'An active affiliate partnership is required'; end if;
 v_disclosure:=case when p_promotion_type='paid' then 'Paid promotion' when p_promotion_type='affiliate' then 'Affiliate link' else 'Product' end;
 insert into public.marketplace_content_product_tags(creator_id,product_id,content_type,content_id,promotion_type,disclosure_label)
 values(auth.uid(),p_product_id,p_content_type,p_content_id,p_promotion_type,v_disclosure)
 on conflict(content_type,content_id,product_id) do update set promotion_type=excluded.promotion_type,disclosure_label=excluded.disclosure_label
 returning id into v_id;
 return v_id;
end; $$;

create or replace function public.marketplace_seller_update_fulfillment(p_order_item_id uuid,p_status text,p_tracking_number text default null,p_tracking_url text default null)
returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare v_order_id uuid;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 if p_status not in ('processing','shipped','delivered') then raise exception 'Invalid fulfillment status'; end if;
 if p_tracking_url is not null and p_tracking_url !~ '^https://[^[:space:]]+$' then raise exception 'Tracking URL must use HTTPS'; end if;
 update public.marketplace_order_items set fulfillment_status=p_status,tracking_number=left(p_tracking_number,120),tracking_url=p_tracking_url,
 shipped_at=case when p_status='shipped' then coalesce(shipped_at,now()) else shipped_at end,
 delivered_at=case when p_status='delivered' then coalesce(delivered_at,now()) else delivered_at end
 where id=p_order_item_id and seller_id=auth.uid() returning order_id into v_order_id;
 if v_order_id is null then raise exception 'Order item not found for this seller'; end if;
 update public.marketplace_orders set status=case when p_status='delivered' then 'delivered' when p_status='shipped' then 'shipped' else 'processing' end,updated_at=now() where id=v_order_id and status in ('paid','processing','shipped');
end; $$;

create or replace function public.marketplace_cancel_order(p_order_id uuid)
returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare v_order public.marketplace_orders; v_item record;
begin
 select * into v_order from public.marketplace_orders where id=p_order_id and buyer_id=auth.uid() for update;
 if not found or v_order.status<>'pending_payment' then raise exception 'Only unpaid orders can be cancelled by the buyer'; end if;
 for v_item in select product_id,quantity from public.marketplace_order_items where order_id=p_order_id loop
  update public.marketplace_products set reserved_quantity=greatest(0,reserved_quantity-v_item.quantity),updated_at=now() where id=v_item.product_id;
 end loop;
 update public.marketplace_orders set status='cancelled',updated_at=now() where id=p_order_id;
end; $$;

create or replace function public.marketplace_create_ad_creative(p_campaign_id uuid,p_headline text,p_body text,p_destination_url text,p_media_path text,p_creative_type text default 'image')
returns uuid language plpgsql security definer set search_path=public,pg_temp as $$
declare v_id uuid;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 if p_headline is null or length(trim(p_headline)) not between 3 and 100 or p_creative_type not in ('image','video','product') then raise exception 'Ad creative is invalid'; end if;
 if p_destination_url is not null and p_destination_url !~ '^https://[^[:space:]]+$' then raise exception 'Destination URL must use HTTPS'; end if;
 insert into public.marketplace_ad_creatives(campaign_id,advertiser_id,headline,body,destination_url,media_path,creative_type)
 select p_campaign_id,auth.uid(),trim(p_headline),left(coalesce(p_body,''),2000),p_destination_url,p_media_path,p_creative_type
 where exists(select 1 from public.marketplace_ad_campaigns c where c.id=p_campaign_id and c.advertiser_id=auth.uid() and c.status in ('draft','pending_review'))
 returning id into v_id;
 if v_id is null then raise exception 'Campaign not found or not editable'; end if;
 return v_id;
end; $$;

create or replace function public.marketplace_record_ad_event(p_campaign_id uuid,p_creative_id uuid,p_event_type text,p_event_key uuid,p_charged_amount numeric default 0)
returns void language plpgsql security definer set search_path=public,pg_temp as $
declare v_inserted integer;
 if coalesce(current_setting('request.jwt.claim.role',true),'')<>'service_role' then raise exception 'Service role required'; end if;
 if p_event_type not in ('impression','click','conversion') or p_event_key is null or p_charged_amount<0 then raise exception 'Invalid ad event'; end if;
 insert into public.marketplace_ad_events(campaign_id,creative_id,event_type,event_key,charged_amount)
 select p_campaign_id,p_creative_id,p_event_type,p_event_key,p_charged_amount
 where exists(select 1 from public.marketplace_ad_campaigns c where c.id=p_campaign_id and c.status='active' and c.spend_amount+p_charged_amount<=c.total_budget and (select coalesce(sum(e.charged_amount),0) from public.marketplace_ad_events e where e.campaign_id=c.id and e.created_at>=date_trunc('day',now()))+p_charged_amount<=c.daily_budget)
 on conflict(event_key) do nothing;
 get diagnostics v_inserted = row_count;
 if v_inserted=1 then update public.marketplace_ad_campaigns set spend_amount=spend_amount+p_charged_amount,updated_at=now() where id=p_campaign_id; end if;
end; $$;

create or replace function public.marketplace_admin_activate_campaign(p_campaign_id uuid)
returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
 perform public.require_tikora_admin();
 update public.marketplace_ad_campaigns set status='active',updated_at=now() where id=p_campaign_id and status='approved';
 if not found then raise exception 'Only an approved campaign can be activated'; end if;
end; $$;

revoke all on function public.marketplace_set_seller_payout_email(text) from public,anon;
revoke all on function public.marketplace_create_affiliate_partnership(uuid,text,integer) from public,anon;
revoke all on function public.marketplace_admin_review_affiliate(uuid,text) from public,anon;
revoke all on function public.marketplace_tag_product(uuid,text,uuid,text) from public,anon;
revoke all on function public.marketplace_seller_update_fulfillment(uuid,text,text,text) from public,anon;
revoke all on function public.marketplace_cancel_order(uuid) from public,anon;
revoke all on function public.marketplace_create_ad_creative(uuid,text,text,text,text,text) from public,anon;
revoke all on function public.marketplace_record_ad_event(uuid,uuid,text,uuid,numeric) from public,anon,authenticated;
revoke all on function public.marketplace_admin_activate_campaign(uuid) from public,anon;
grant execute on function public.marketplace_set_seller_payout_email(text),public.marketplace_create_affiliate_partnership(uuid,text,integer),public.marketplace_tag_product(uuid,text,uuid,text),public.marketplace_seller_update_fulfillment(uuid,text,text,text),public.marketplace_cancel_order(uuid),public.marketplace_create_ad_creative(uuid,text,text,text,text,text) to authenticated;
grant execute on function public.marketplace_admin_review_affiliate(uuid,text),public.marketplace_admin_activate_campaign(uuid) to authenticated;
grant execute on function public.marketplace_record_ad_event(uuid,uuid,text,uuid,numeric) to service_role;


create or replace function public.marketplace_admin_review_advertiser(p_advertiser_id uuid,p_status text,p_note text default '')
returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
 perform public.require_tikora_admin();
 if p_status not in ('verified','rejected','suspended') then raise exception 'Invalid advertiser decision'; end if;
 update public.marketplace_advertiser_accounts set verification_status=p_status,updated_at=now() where user_id=p_advertiser_id;
 if not found then raise exception 'Advertiser not found'; end if;
 insert into public.tikora_admin_audit_log(action,target_user_id,details) values('marketplace_advertiser_review',p_advertiser_id,jsonb_build_object('status',p_status,'note',left(coalesce(p_note,''),500)));
end; $$;
revoke all on function public.marketplace_admin_review_advertiser(uuid,text,text) from public,anon;
grant execute on function public.marketplace_admin_review_advertiser(uuid,text,text) to authenticated;
 then raise exception 'Tracking URL must use HTTPS'; end if;
 select order_id,fulfillment_status into v_order_id,v_current from public.marketplace_order_items where id=p_order_item_id and seller_id=auth.uid() for update;
 if v_order_id is null then raise exception 'Order item not found for this seller'; end if;
 if not ((v_current='unfulfilled' and p_status='processing') or (v_current='processing' and p_status='shipped') or (v_current='shipped' and p_status='delivered')) then raise exception 'Invalid fulfillment transition'; end if;
 update public.marketplace_order_items set fulfillment_status=p_status,tracking_number=coalesce(left(p_tracking_number,120),tracking_number),tracking_url=coalesce(p_tracking_url,tracking_url),
 shipped_at=case when p_status='shipped' then coalesce(shipped_at,now()) else shipped_at end,
 delivered_at=case when p_status='delivered' then coalesce(delivered_at,now()) else delivered_at end
 where id=p_order_item_id;
 update public.marketplace_orders o set status=case
  when not exists(select 1 from public.marketplace_order_items i where i.order_id=v_order_id and i.fulfillment_status<>'delivered') then 'delivered'
  when not exists(select 1 from public.marketplace_order_items i where i.order_id=v_order_id and i.fulfillment_status not in ('shipped','delivered')) then 'shipped'
  when exists(select 1 from public.marketplace_order_items i where i.order_id=v_order_id and i.fulfillment_status='processing') then 'processing'
  else 'paid' end,updated_at=now() where o.id=v_order_id and o.status in ('paid','processing','shipped','delivered');
end; $;

create or replace function public.marketplace_cancel_order(p_order_id uuid)
returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare v_order public.marketplace_orders; v_item record;
begin
 select * into v_order from public.marketplace_orders where id=p_order_id and buyer_id=auth.uid() for update;
 if not found or v_order.status<>'pending_payment' then raise exception 'Only unpaid orders can be cancelled by the buyer'; end if;
 for v_item in select product_id,quantity from public.marketplace_order_items where order_id=p_order_id loop
  update public.marketplace_products set reserved_quantity=greatest(0,reserved_quantity-v_item.quantity),updated_at=now() where id=v_item.product_id;
 end loop;
 update public.marketplace_orders set status='cancelled',updated_at=now() where id=p_order_id;
end; $$;

create or replace function public.marketplace_create_ad_creative(p_campaign_id uuid,p_headline text,p_body text,p_destination_url text,p_media_path text,p_creative_type text default 'image')
returns uuid language plpgsql security definer set search_path=public,pg_temp as $$
declare v_id uuid;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 if p_headline is null or length(trim(p_headline)) not between 3 and 100 or p_creative_type not in ('image','video','product') then raise exception 'Ad creative is invalid'; end if;
 if p_destination_url is not null and p_destination_url !~ '^https://[^[:space:]]+$' then raise exception 'Destination URL must use HTTPS'; end if;
 insert into public.marketplace_ad_creatives(campaign_id,advertiser_id,headline,body,destination_url,media_path,creative_type)
 select p_campaign_id,auth.uid(),trim(p_headline),left(coalesce(p_body,''),2000),p_destination_url,p_media_path,p_creative_type
 where exists(select 1 from public.marketplace_ad_campaigns c where c.id=p_campaign_id and c.advertiser_id=auth.uid() and c.status in ('draft','pending_review'))
 returning id into v_id;
 if v_id is null then raise exception 'Campaign not found or not editable'; end if;
 return v_id;
end; $$;

create or replace function public.marketplace_record_ad_event(p_campaign_id uuid,p_creative_id uuid,p_event_type text,p_event_key uuid,p_viewer_id uuid)
returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare v_inserted integer; v_campaign public.marketplace_ad_campaigns; v_charge numeric(12,2):=0; v_daily_spend numeric(12,2);
begin
 if coalesce(current_setting('request.jwt.claim.role',true),'')<>'service_role' then raise exception 'Service role required'; end if;
 if p_event_type not in ('impression','click','conversion') or p_event_key is null then raise exception 'Invalid ad event'; end if;
 select * into v_campaign from public.marketplace_ad_campaigns where id=p_campaign_id for update;
 if not found or v_campaign.status<>'active' or (v_campaign.starts_at is not null and v_campaign.starts_at>now()) or (v_campaign.ends_at is not null and v_campaign.ends_at<=now()) then raise exception 'Campaign is not delivering'; end if;
 if p_creative_id is not null and not exists(select 1 from public.marketplace_ad_creatives where id=p_creative_id and campaign_id=p_campaign_id) then raise exception 'Creative does not belong to campaign'; end if;
 if p_viewer_id is not null and (select count(*) from public.marketplace_ad_events where viewer_id=p_viewer_id and created_at>now()-interval '1 minute')>=20 then raise exception 'Ad event rate limit exceeded'; end if;
 if p_event_type='impression' and p_viewer_id is not null and exists(select 1 from public.marketplace_ad_events where viewer_id=p_viewer_id and creative_id=p_creative_id and event_type='impression' and created_at>now()-interval '24 hours') then return; end if;
 if v_campaign.billing_model='cpc' and p_event_type='click' then v_charge:=v_campaign.bid_amount;
 elsif v_campaign.billing_model='cpm' and p_event_type='impression' then v_charge:=round(v_campaign.bid_amount/1000.0,2);
 end if;
 select coalesce(sum(charged_amount),0) into v_daily_spend from public.marketplace_ad_events where campaign_id=p_campaign_id and created_at>=date_trunc('day',now());
 if v_campaign.spend_amount+v_charge>v_campaign.total_budget or v_daily_spend+v_charge>v_campaign.daily_budget then raise exception 'Campaign budget limit reached'; end if;
 insert into public.marketplace_ad_events(campaign_id,creative_id,event_type,event_key,charged_amount,viewer_id)
 values(p_campaign_id,p_creative_id,p_event_type,p_event_key,v_charge,p_viewer_id) on conflict(event_key) do nothing;
 get diagnostics v_inserted = row_count;
 if v_inserted=1 then update public.marketplace_ad_campaigns set spend_amount=spend_amount+v_charge,updated_at=now() where id=p_campaign_id; end if;
end; $$;

create or replace function public.marketplace_get_sponsored_ads(p_region text default null,p_language text default null,p_limit integer default 3)
returns table(creative_id uuid,campaign_id uuid,headline text,body text,destination_url text,media_path text,disclosure_label text)
language plpgsql stable security definer set search_path=public,pg_temp as $$
begin
 if auth.uid() is null then return; end if;
 return query
 select cr.id,c.id,cr.headline,cr.body,cr.destination_url,cr.media_path,cr.disclosure_label
 from public.marketplace_ad_creatives cr
 join public.marketplace_ad_campaigns c on c.id=cr.campaign_id
 join public.marketplace_advertiser_accounts a on a.user_id=c.advertiser_id
 where c.status='active' and a.verification_status='verified'
 and exists(select 1 from public.live_ranking_age_verification av where av.user_id=auth.uid() and av.is_eligible=true)
 and (c.starts_at is null or c.starts_at<=now()) and (c.ends_at is null or c.ends_at>now())
 and c.spend_amount<c.total_budget
 and (c.targeting->>'region' is null or c.targeting->>'region'=p_region)
 and (c.targeting->>'language' is null or c.targeting->>'language'=p_language)
 order by c.created_at desc
 limit greatest(1,least(coalesce(p_limit,3),10));
end; $$;

create or replace function public.marketplace_get_campaign_analytics(p_campaign_id uuid)
returns table(impressions bigint,clicks bigint,conversions bigint,spend numeric)
language plpgsql stable security definer set search_path=public,pg_temp as $$
begin
 if auth.uid() is null or not exists(select 1 from public.marketplace_ad_campaigns c where c.id=p_campaign_id and (c.advertiser_id=auth.uid() or public.is_tikora_admin())) then raise exception 'Campaign access denied'; end if;
 return query select count(*) filter(where e.event_type='impression'),count(*) filter(where e.event_type='click'),count(*) filter(where e.event_type='conversion'),coalesce(sum(e.charged_amount),0)
 from public.marketplace_ad_events e where e.campaign_id=p_campaign_id;
end; $$;

create or replace function public.marketplace_admin_activate_campaign(p_campaign_id uuid)
returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
 perform public.require_tikora_admin();
 update public.marketplace_ad_campaigns set status='active',updated_at=now() where id=p_campaign_id and status='approved';
 if not found then raise exception 'Only an approved campaign can be activated'; end if;
end; $$;

revoke all on function public.marketplace_set_seller_payout_email(text) from public,anon;
revoke all on function public.marketplace_create_affiliate_partnership(uuid,text,integer) from public,anon;
revoke all on function public.marketplace_admin_review_affiliate(uuid,text) from public,anon;
revoke all on function public.marketplace_tag_product(uuid,text,uuid,text) from public,anon;
revoke all on function public.marketplace_seller_update_fulfillment(uuid,text,text,text) from public,anon;
revoke all on function public.marketplace_cancel_order(uuid) from public,anon;
revoke all on function public.marketplace_create_ad_creative(uuid,text,text,text,text,text) from public,anon;
revoke all on function public.marketplace_record_ad_event(uuid,uuid,text,uuid,uuid) from public,anon,authenticated;
revoke all on function public.marketplace_get_sponsored_ads(text,text,integer) from public,anon;
revoke all on function public.marketplace_get_campaign_analytics(uuid) from public,anon;
revoke all on function public.marketplace_admin_activate_campaign(uuid) from public,anon;
grant execute on function public.marketplace_set_seller_payout_email(text),public.marketplace_create_affiliate_partnership(uuid,text,integer),public.marketplace_tag_product(uuid,text,uuid,text),public.marketplace_seller_update_fulfillment(uuid,text,text,text),public.marketplace_cancel_order(uuid),public.marketplace_create_ad_creative(uuid,text,text,text,text,text) to authenticated;
grant execute on function public.marketplace_admin_review_affiliate(uuid,text),public.marketplace_admin_activate_campaign(uuid) to authenticated;
grant execute on function public.marketplace_record_ad_event(uuid,uuid,text,uuid,uuid) to service_role;
grant execute on function public.marketplace_get_sponsored_ads(text,text,integer),public.marketplace_get_campaign_analytics(uuid) to authenticated;


create or replace function public.marketplace_admin_review_advertiser(p_advertiser_id uuid,p_status text,p_note text default '')
returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
 perform public.require_tikora_admin();
 if p_status not in ('verified','rejected','suspended') then raise exception 'Invalid advertiser decision'; end if;
 update public.marketplace_advertiser_accounts set verification_status=p_status,updated_at=now() where user_id=p_advertiser_id;
 if not found then raise exception 'Advertiser not found'; end if;
 insert into public.tikora_admin_audit_log(action,target_user_id,details) values('marketplace_advertiser_review',p_advertiser_id,jsonb_build_object('status',p_status,'note',left(coalesce(p_note,''),500)));
end; $$;
revoke all on function public.marketplace_admin_review_advertiser(uuid,text,text) from public,anon;
grant execute on function public.marketplace_admin_review_advertiser(uuid,text,text) to authenticated;
 or p_objective not in ('reach','traffic','engagement','sales') or p_billing_model not in ('cpm','cpc') then raise exception 'Campaign budget, bid or objective is invalid'; end if;
 if p_starts_at is not null and p_ends_at is not null and p_ends_at<=p_starts_at then raise exception 'Campaign end must follow its start'; end if;
 if jsonb_typeof(coalesce(p_targeting,'{}'::jsonb))<>'object' or octet_length(coalesce(p_targeting,'{}'::jsonb)::text)>4000 then raise exception 'Targeting options are invalid'; end if;
 if exists(select 1 from jsonb_object_keys(coalesce(p_targeting,'{}'::jsonb)) k where k not in ('region','language','age_min')) then raise exception 'Only region, language and minimum age targeting are permitted'; end if;
 if coalesce((p_targeting->>'age_min')::integer,18)<18 then raise exception 'Advertising targeting is restricted to adults aged 18 or older'; end if;
 if p_campaign_id is null then
  insert into public.marketplace_ad_campaigns(advertiser_id,name,objective,daily_budget,total_budget,currency_code,targeting,starts_at,ends_at,status)
  values(auth.uid(),trim(p_name),p_objective,p_daily_budget,p_total_budget,p_currency_code,p_targeting,p_starts_at,p_ends_at,'pending_review') returning id into v_id;
 else
  update public.marketplace_ad_campaigns set name=trim(p_name),objective=p_objective,daily_budget=p_daily_budget,total_budget=p_total_budget,currency_code=p_currency_code,targeting=p_targeting,starts_at=p_starts_at,ends_at=p_ends_at,status='pending_review',updated_at=now()
  where id=p_campaign_id and advertiser_id=auth.uid() and status in ('draft','rejected','paused') returning id into v_id;
  if v_id is null then raise exception 'Campaign cannot be updated'; end if;
 end if;
 return v_id;
end; $$;

create or replace function public.marketplace_admin_review_seller(p_seller_id uuid,p_account_status text,p_verification_status text,p_note text default '')
returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
 perform public.require_tikora_admin();
 if p_account_status not in ('active','suspended','closed') or p_verification_status not in ('verified','rejected','suspended') then raise exception 'Invalid seller decision'; end if;
 update public.marketplace_seller_profiles set account_status=p_account_status,verification_status=p_verification_status,reviewed_by=auth.uid(),reviewed_at=now(),review_note=left(coalesce(p_note,''),2000),updated_at=now() where user_id=p_seller_id;
 if not found then raise exception 'Seller not found'; end if;
 insert into public.tikora_admin_audit_log(action,target_user_id,details) values('marketplace_seller_review',p_seller_id,jsonb_build_object('account_status',p_account_status,'verification_status',p_verification_status,'note',left(coalesce(p_note,''),500)));
end; $$;

create or replace function public.marketplace_admin_review_campaign(p_campaign_id uuid,p_status text,p_note text default '')
returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
 perform public.require_tikora_admin();
 if p_status not in ('approved','rejected','paused') then raise exception 'Invalid campaign decision'; end if;
 update public.marketplace_ad_campaigns set status=case when p_status='approved' then 'approved' else p_status end,reviewed_by=auth.uid(),reviewed_at=now(),review_note=left(coalesce(p_note,''),2000),updated_at=now() where id=p_campaign_id and status in ('pending_review','approved','active','paused');
 if not found then raise exception 'Campaign not found or not reviewable'; end if;
 insert into public.tikora_admin_audit_log(action,details) values('marketplace_ad_campaign_review',jsonb_build_object('campaign_id',p_campaign_id,'status',p_status,'note',left(coalesce(p_note,''),500)));
end; $$;

create or replace function public.marketplace_admin_review_refund(p_refund_id uuid,p_status text,p_note text default '')
returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
 perform public.require_tikora_admin();
 if p_status not in ('approved','rejected') then raise exception 'Invalid refund decision'; end if;
 update public.marketplace_refunds set status=p_status,reviewed_by=auth.uid(),reviewed_at=now(),review_note=left(coalesce(p_note,''),2000),updated_at=now() where id=p_refund_id and status='requested';
 if not found then raise exception 'Refund request not found or already reviewed'; end if;
 insert into public.tikora_admin_audit_log(action,details) values('marketplace_refund_review',jsonb_build_object('refund_id',p_refund_id,'status',p_status));
end; $$;

create or replace function public.marketplace_admin_settlement_paid(p_settlement_id uuid,p_provider_payout_id text)
returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
 perform public.require_tikora_admin();
 if p_provider_payout_id is null or length(trim(p_provider_payout_id))<4 then raise exception 'External payout reference is required'; end if;
 update public.marketplace_seller_settlements set status='paid',provider_payout_id=trim(p_provider_payout_id),paid_at=now() where id=p_settlement_id and status in ('pending','eligible');
 if not found then raise exception 'Settlement not payable'; end if;
 insert into public.tikora_admin_audit_log(action,details) values('marketplace_seller_settlement_paid',jsonb_build_object('settlement_id',p_settlement_id,'provider_reference',trim(p_provider_payout_id)));
end; $$;

create or replace function public.marketplace_admin_record_dispute(p_order_id uuid,p_provider_case_id text,p_status text,p_reason text default null,p_amount numeric default null,p_currency_code text default null,p_payload jsonb default '{}'::jsonb)
returns uuid language plpgsql security definer set search_path=public,pg_temp as $$
declare v_id uuid;
begin
 perform public.require_tikora_admin();
 insert into public.marketplace_disputes(order_id,provider_case_id,status,reason,amount,currency_code,provider_payload)
 values(p_order_id,p_provider_case_id,p_status,p_reason,p_amount,p_currency_code,coalesce(p_payload,'{}'::jsonb))
 on conflict(provider_case_id) do update set status=excluded.status,reason=excluded.reason,amount=excluded.amount,currency_code=excluded.currency_code,provider_payload=excluded.provider_payload,updated_at=now()
 returning id into v_id;
 update public.marketplace_orders set status='disputed',updated_at=now() where id=p_order_id and status not in ('refunded','cancelled');
 return v_id;
end; $$;

create or replace function public.marketplace_expire_order_reservations()
returns integer language plpgsql security definer set search_path=public,pg_temp as $$
declare v_order record; v_item record; v_count integer:=0;
begin
 if coalesce(current_setting('request.jwt.claim.role',true),'')<>'service_role' then raise exception 'Service role required'; end if;
 for v_order in select id from public.marketplace_orders where status='pending_payment' and reserved_until<=now() for update skip locked loop
  for v_item in select product_id,quantity from public.marketplace_order_items where order_id=v_order.id loop
   update public.marketplace_products set reserved_quantity=greatest(0,reserved_quantity-v_item.quantity),updated_at=now() where id=v_item.product_id;
  end loop;
  update public.marketplace_orders set status='cancelled',updated_at=now() where id=v_order.id;
  v_count:=v_count+1;
 end loop;
 return v_count;
end; $$;

revoke all on function public.marketplace_upsert_seller_profile(text,text,text) from public,anon;
revoke all on function public.marketplace_save_product(uuid,uuid,text,text,numeric,text,integer,text,text) from public,anon;
revoke all on function public.marketplace_add_to_cart(uuid,integer,text) from public,anon;
revoke all on function public.marketplace_create_order(uuid,jsonb) from public,anon;
revoke all on function public.marketplace_set_provider_order(uuid,text) from public,anon;
revoke all on function public.marketplace_capture_order(uuid,text,text,numeric,text) from public,anon,authenticated;
revoke all on function public.marketplace_request_refund(uuid,numeric,text) from public,anon;
revoke all on function public.marketplace_upsert_advertiser(text,text) from public,anon;
revoke all on function public.marketplace_submit_ad_campaign(uuid,text,text,numeric,numeric,text,jsonb,timestamptz,timestamptz) from public,anon;
revoke all on function public.marketplace_admin_review_seller(uuid,text,text,text) from public,anon;
revoke all on function public.marketplace_admin_review_campaign(uuid,text,text) from public,anon;
revoke all on function public.marketplace_admin_review_refund(uuid,text,text) from public,anon;
revoke all on function public.marketplace_admin_settlement_paid(uuid,text) from public,anon;
revoke all on function public.marketplace_admin_record_dispute(uuid,text,text,text,numeric,text,jsonb) from public,anon;
revoke all on function public.marketplace_expire_order_reservations() from public,anon,authenticated;
grant execute on function public.marketplace_upsert_seller_profile(text,text,text),public.marketplace_save_product(uuid,uuid,text,text,numeric,text,integer,text,text),public.marketplace_add_to_cart(uuid,integer,text),public.marketplace_create_order(uuid,jsonb),public.marketplace_set_provider_order(uuid,text),public.marketplace_request_refund(uuid,numeric,text),public.marketplace_upsert_advertiser(text,text),public.marketplace_submit_ad_campaign(uuid,text,text,numeric,numeric,text,jsonb,timestamptz,timestamptz) to authenticated;
grant execute on function public.marketplace_capture_order(uuid,text,text,numeric,text),public.marketplace_expire_order_reservations() to service_role;
grant execute on function public.marketplace_admin_review_seller(uuid,text,text,text),public.marketplace_admin_review_campaign(uuid,text,text),public.marketplace_admin_review_refund(uuid,text,text),public.marketplace_admin_settlement_paid(uuid,text),public.marketplace_admin_record_dispute(uuid,text,text,text,numeric,text,jsonb) to authenticated;


-- Seller-controlled media remains in a private bucket; signed URLs are generated only after RLS checks.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('tikora-marketplace-media','tikora-marketplace-media',false,52428800,array['image/jpeg','image/png','image/webp','image/avif','video/mp4','video/webm'])
on conflict(id) do update set public=false,file_size_limit=52428800,allowed_mime_types=excluded.allowed_mime_types;

create policy marketplace_media_upload_verified_seller on storage.objects for insert to authenticated
with check (bucket_id='tikora-marketplace-media' and (storage.foldername(name))[1]=(select auth.uid())::text
 and exists(select 1 from public.marketplace_seller_profiles s where s.user_id=(select auth.uid()) and s.account_status='active' and s.verification_status='verified'));
create policy marketplace_media_owner_or_published_read on storage.objects for select to anon,authenticated
using (bucket_id='tikora-marketplace-media' and (
 (storage.foldername(name))[1]=(select auth.uid())::text
 or exists(select 1 from public.marketplace_product_media m join public.marketplace_products p on p.id=m.product_id where m.storage_path=name and p.status='active')
 or public.is_tikora_admin()
));
create policy marketplace_media_owner_delete on storage.objects for delete to authenticated
using (bucket_id='tikora-marketplace-media' and (storage.foldername(name))[1]=(select auth.uid())::text);

create policy marketplace_product_media_public_read on public.marketplace_product_media for select to anon,authenticated using (exists(select 1 from public.marketplace_products p where p.id=product_id and p.status='active') or seller_id=(select auth.uid()) or public.is_tikora_admin());
create policy marketplace_product_media_seller_insert on public.marketplace_product_media for insert to authenticated
with check (seller_id=(select auth.uid()) and exists(select 1 from public.marketplace_products p where p.id=product_id and p.seller_id=(select auth.uid())));
create policy marketplace_product_media_seller_delete on public.marketplace_product_media for delete to authenticated
using (seller_id=(select auth.uid()) or public.is_tikora_admin());
grant insert,delete on public.marketplace_product_media to authenticated;

create or replace function public.marketplace_set_seller_payout_email(p_paypal_email text)
returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 if p_paypal_email !~* '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then raise exception 'Enter a valid PayPal email address'; end if;
 update public.marketplace_seller_profiles set paypal_email=lower(trim(p_paypal_email)),updated_at=now() where user_id=auth.uid();
 if not found then raise exception 'Create a seller profile first'; end if;
end; $$;

create or replace function public.marketplace_create_affiliate_partnership(p_seller_id uuid,p_referral_code text,p_commission_bps integer default 500)
returns uuid language plpgsql security definer set search_path=public,pg_temp as $$
declare v_id uuid;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 if p_seller_id=auth.uid() or p_commission_bps not between 0 and 5000 or p_referral_code !~ '^[A-Z0-9-]{4,24}$' then raise exception 'Affiliate partnership details are invalid'; end if;
 if not exists(select 1 from public.marketplace_seller_profiles where user_id=p_seller_id and account_status='active' and verification_status='verified') then raise exception 'Seller is not eligible for affiliate partnerships'; end if;
 insert into public.marketplace_affiliate_partnerships(seller_id,creator_id,commission_bps,referral_code)
 values(p_seller_id,auth.uid(),p_commission_bps,p_referral_code)
 on conflict(seller_id,creator_id) do update set commission_bps=excluded.commission_bps,referral_code=excluded.referral_code,status='pending',updated_at=now()
 returning id into v_id;
 return v_id;
end; $$;

create or replace function public.marketplace_admin_review_affiliate(p_partnership_id uuid,p_status text)
returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
 perform public.require_tikora_admin();
 if p_status not in ('active','rejected','paused','ended') then raise exception 'Invalid affiliate decision'; end if;
 update public.marketplace_affiliate_partnerships set status=p_status,updated_at=now() where id=p_partnership_id and status in ('pending','active','paused');
 if not found then raise exception 'Affiliate partnership not found'; end if;
 insert into public.tikora_admin_audit_log(action,details) values('marketplace_affiliate_review',jsonb_build_object('partnership_id',p_partnership_id,'status',p_status));
end; $$;

create or replace function public.marketplace_tag_product(p_product_id uuid,p_content_type text,p_content_id uuid,p_promotion_type text default 'organic')
returns uuid language plpgsql security definer set search_path=public,pg_temp as $$
declare v_id uuid; v_disclosure text;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 if p_content_type='post' then
  if not exists(select 1 from public.posts where id=p_content_id and author_id=auth.uid()) then raise exception 'You can only tag products in your own posts'; end if;
 elsif p_content_type='live_room' then
  if not exists(select 1 from public.live_rooms where id=p_content_id and host_id=auth.uid()) then raise exception 'You can only tag products in your own LIVE room'; end if;
 else raise exception 'Unsupported content type'; end if;
 if not exists(select 1 from public.marketplace_products where id=p_product_id and status='active') then raise exception 'Product is unavailable'; end if;
 if p_promotion_type not in ('organic','affiliate','paid') then raise exception 'Invalid promotion type'; end if;
 if p_promotion_type='affiliate' and not exists(select 1 from public.marketplace_affiliate_partnerships a join public.marketplace_products p on p.seller_id=a.seller_id where a.creator_id=auth.uid() and a.status='active' and p.id=p_product_id) then raise exception 'An active affiliate partnership is required'; end if;
 v_disclosure:=case when p_promotion_type='paid' then 'Paid promotion' when p_promotion_type='affiliate' then 'Affiliate link' else 'Product' end;
 insert into public.marketplace_content_product_tags(creator_id,product_id,content_type,content_id,promotion_type,disclosure_label)
 values(auth.uid(),p_product_id,p_content_type,p_content_id,p_promotion_type,v_disclosure)
 on conflict(content_type,content_id,product_id) do update set promotion_type=excluded.promotion_type,disclosure_label=excluded.disclosure_label
 returning id into v_id;
 return v_id;
end; $$;

create or replace function public.marketplace_seller_update_fulfillment(p_order_item_id uuid,p_status text,p_tracking_number text default null,p_tracking_url text default null)
returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare v_order_id uuid;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 if p_status not in ('processing','shipped','delivered') then raise exception 'Invalid fulfillment status'; end if;
 if p_tracking_url is not null and p_tracking_url !~ '^https://[^[:space:]]+$' then raise exception 'Tracking URL must use HTTPS'; end if;
 update public.marketplace_order_items set fulfillment_status=p_status,tracking_number=left(p_tracking_number,120),tracking_url=p_tracking_url,
 shipped_at=case when p_status='shipped' then coalesce(shipped_at,now()) else shipped_at end,
 delivered_at=case when p_status='delivered' then coalesce(delivered_at,now()) else delivered_at end
 where id=p_order_item_id and seller_id=auth.uid() returning order_id into v_order_id;
 if v_order_id is null then raise exception 'Order item not found for this seller'; end if;
 update public.marketplace_orders set status=case when p_status='delivered' then 'delivered' when p_status='shipped' then 'shipped' else 'processing' end,updated_at=now() where id=v_order_id and status in ('paid','processing','shipped');
end; $$;

create or replace function public.marketplace_cancel_order(p_order_id uuid)
returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare v_order public.marketplace_orders; v_item record;
begin
 select * into v_order from public.marketplace_orders where id=p_order_id and buyer_id=auth.uid() for update;
 if not found or v_order.status<>'pending_payment' then raise exception 'Only unpaid orders can be cancelled by the buyer'; end if;
 for v_item in select product_id,quantity from public.marketplace_order_items where order_id=p_order_id loop
  update public.marketplace_products set reserved_quantity=greatest(0,reserved_quantity-v_item.quantity),updated_at=now() where id=v_item.product_id;
 end loop;
 update public.marketplace_orders set status='cancelled',updated_at=now() where id=p_order_id;
end; $$;

create or replace function public.marketplace_create_ad_creative(p_campaign_id uuid,p_headline text,p_body text,p_destination_url text,p_media_path text,p_creative_type text default 'image')
returns uuid language plpgsql security definer set search_path=public,pg_temp as $$
declare v_id uuid;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 if p_headline is null or length(trim(p_headline)) not between 3 and 100 or p_creative_type not in ('image','video','product') then raise exception 'Ad creative is invalid'; end if;
 if p_destination_url is not null and p_destination_url !~ '^https://[^[:space:]]+$' then raise exception 'Destination URL must use HTTPS'; end if;
 insert into public.marketplace_ad_creatives(campaign_id,advertiser_id,headline,body,destination_url,media_path,creative_type)
 select p_campaign_id,auth.uid(),trim(p_headline),left(coalesce(p_body,''),2000),p_destination_url,p_media_path,p_creative_type
 where exists(select 1 from public.marketplace_ad_campaigns c where c.id=p_campaign_id and c.advertiser_id=auth.uid() and c.status in ('draft','pending_review'))
 returning id into v_id;
 if v_id is null then raise exception 'Campaign not found or not editable'; end if;
 return v_id;
end; $$;

create or replace function public.marketplace_record_ad_event(p_campaign_id uuid,p_creative_id uuid,p_event_type text,p_event_key uuid,p_charged_amount numeric default 0)
returns void language plpgsql security definer set search_path=public,pg_temp as $
declare v_inserted integer;
 if coalesce(current_setting('request.jwt.claim.role',true),'')<>'service_role' then raise exception 'Service role required'; end if;
 if p_event_type not in ('impression','click','conversion') or p_event_key is null or p_charged_amount<0 then raise exception 'Invalid ad event'; end if;
 insert into public.marketplace_ad_events(campaign_id,creative_id,event_type,event_key,charged_amount)
 select p_campaign_id,p_creative_id,p_event_type,p_event_key,p_charged_amount
 where exists(select 1 from public.marketplace_ad_campaigns c where c.id=p_campaign_id and c.status='active' and c.spend_amount+p_charged_amount<=c.total_budget and (select coalesce(sum(e.charged_amount),0) from public.marketplace_ad_events e where e.campaign_id=c.id and e.created_at>=date_trunc('day',now()))+p_charged_amount<=c.daily_budget)
 on conflict(event_key) do nothing;
 get diagnostics v_inserted = row_count;
 if v_inserted=1 then update public.marketplace_ad_campaigns set spend_amount=spend_amount+p_charged_amount,updated_at=now() where id=p_campaign_id; end if;
end; $$;

create or replace function public.marketplace_admin_activate_campaign(p_campaign_id uuid)
returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
 perform public.require_tikora_admin();
 update public.marketplace_ad_campaigns set status='active',updated_at=now() where id=p_campaign_id and status='approved';
 if not found then raise exception 'Only an approved campaign can be activated'; end if;
end; $$;

revoke all on function public.marketplace_set_seller_payout_email(text) from public,anon;
revoke all on function public.marketplace_create_affiliate_partnership(uuid,text,integer) from public,anon;
revoke all on function public.marketplace_admin_review_affiliate(uuid,text) from public,anon;
revoke all on function public.marketplace_tag_product(uuid,text,uuid,text) from public,anon;
revoke all on function public.marketplace_seller_update_fulfillment(uuid,text,text,text) from public,anon;
revoke all on function public.marketplace_cancel_order(uuid) from public,anon;
revoke all on function public.marketplace_create_ad_creative(uuid,text,text,text,text,text) from public,anon;
revoke all on function public.marketplace_record_ad_event(uuid,uuid,text,uuid,numeric) from public,anon,authenticated;
revoke all on function public.marketplace_admin_activate_campaign(uuid) from public,anon;
grant execute on function public.marketplace_set_seller_payout_email(text),public.marketplace_create_affiliate_partnership(uuid,text,integer),public.marketplace_tag_product(uuid,text,uuid,text),public.marketplace_seller_update_fulfillment(uuid,text,text,text),public.marketplace_cancel_order(uuid),public.marketplace_create_ad_creative(uuid,text,text,text,text,text) to authenticated;
grant execute on function public.marketplace_admin_review_affiliate(uuid,text),public.marketplace_admin_activate_campaign(uuid) to authenticated;
grant execute on function public.marketplace_record_ad_event(uuid,uuid,text,uuid,numeric) to service_role;


create or replace function public.marketplace_admin_review_advertiser(p_advertiser_id uuid,p_status text,p_note text default '')
returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
 perform public.require_tikora_admin();
 if p_status not in ('verified','rejected','suspended') then raise exception 'Invalid advertiser decision'; end if;
 update public.marketplace_advertiser_accounts set verification_status=p_status,updated_at=now() where user_id=p_advertiser_id;
 if not found then raise exception 'Advertiser not found'; end if;
 insert into public.tikora_admin_audit_log(action,target_user_id,details) values('marketplace_advertiser_review',p_advertiser_id,jsonb_build_object('status',p_status,'note',left(coalesce(p_note,''),500)));
end; $$;
revoke all on function public.marketplace_admin_review_advertiser(uuid,text,text) from public,anon;
grant execute on function public.marketplace_admin_review_advertiser(uuid,text,text) to authenticated;


create or replace function public.marketplace_open_dispute(p_order_id uuid,p_reason text)
returns uuid language plpgsql security definer set search_path=public,pg_temp as $$
declare v_order public.marketplace_orders; v_id uuid; v_case text;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 select * into v_order from public.marketplace_orders where id=p_order_id and buyer_id=auth.uid() for update;
 if not found or v_order.status not in ('paid','processing','shipped','delivered','partially_refunded') then raise exception 'Order is not eligible for a dispute'; end if;
 if length(trim(coalesce(p_reason,''))) not between 5 and 2000 then raise exception 'Dispute reason is required'; end if;
 if exists(select 1 from public.marketplace_disputes where order_id=p_order_id and status in ('open','under_review')) then raise exception 'An open dispute already exists for this order'; end if;
 v_case:='TIKORA-'||replace(gen_random_uuid()::text,'-','');
 insert into public.marketplace_disputes(order_id,provider_case_id,status,reason,amount,currency_code)
 values(p_order_id,v_case,'open',left(trim(p_reason),2000),v_order.total_amount,v_order.currency_code) returning id into v_id;
 update public.marketplace_orders set status='disputed',updated_at=now() where id=p_order_id;
 update public.marketplace_seller_settlements set status='held' where order_item_id in (select id from public.marketplace_order_items where order_id=p_order_id) and status in ('pending','eligible');
 return v_id;
end; $$;
revoke all on function public.marketplace_open_dispute(uuid,text) from public,anon;
grant execute on function public.marketplace_open_dispute(uuid,text) to authenticated;


alter table public.marketplace_disputes add column if not exists reviewed_by uuid references public.profiles(id);
alter table public.marketplace_disputes add column if not exists reviewed_at timestamptz;
alter table public.marketplace_disputes add column if not exists review_note text;

create or replace function public.marketplace_admin_resolve_dispute(p_dispute_id uuid,p_status text,p_note text default '')
returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare v_order_id uuid;
begin
 perform public.require_tikora_admin();
 if p_status not in ('won','lost','resolved','closed') then raise exception 'Invalid dispute resolution'; end if;
 update public.marketplace_disputes set status=p_status,reviewed_by=auth.uid(),reviewed_at=now(),review_note=left(coalesce(p_note,''),2000),updated_at=now()
 where id=p_dispute_id and status in ('open','under_review') returning order_id into v_order_id;
 if v_order_id is null then raise exception 'Dispute is not open'; end if;
 if p_status='lost' then
  update public.marketplace_seller_settlements set status='reversed' where order_item_id in (select id from public.marketplace_order_items where order_id=v_order_id) and status<>'paid';
  update public.marketplace_affiliate_commissions set status='reversed' where order_item_id in (select id from public.marketplace_order_items where order_id=v_order_id);
  update public.marketplace_orders set status='refunded',updated_at=now() where id=v_order_id;
 elsif not exists(select 1 from public.marketplace_disputes where order_id=v_order_id and status in ('open','under_review')) then
  update public.marketplace_seller_settlements set status='pending' where order_item_id in (select id from public.marketplace_order_items where order_id=v_order_id) and status='held';
  update public.marketplace_orders set status=case when not exists(select 1 from public.marketplace_order_items where order_id=v_order_id and fulfillment_status<>'delivered') then 'delivered' else 'paid' end,updated_at=now() where id=v_order_id and status='disputed';
 end if;
 insert into public.tikora_admin_audit_log(action,target_record_id,details) values('marketplace_dispute_resolution',p_dispute_id,jsonb_build_object('order_id',v_order_id,'status',p_status,'note',left(coalesce(p_note,''),500)));
end; $$;
revoke all on function public.marketplace_admin_resolve_dispute(uuid,text,text) from public,anon;
grant execute on function public.marketplace_admin_resolve_dispute(uuid,text,text) to authenticated;
