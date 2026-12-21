// Phase 14 CI validation entrypoint.
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'

const migration=readFileSync('supabase/migrations/20261221010000_phase14_marketplace_social_commerce_advertising.sql','utf8')
const marketplace=readFileSync('src/Phase14Marketplace.tsx','utf8')
const admin=readFileSync('src/Phase14CommerceAdmin.tsx','utf8')
const app=readFileSync('src/App.tsx','utf8')
const config=readFileSync('supabase/config.toml','utf8')

for(const table of [
 'marketplace_categories','marketplace_seller_profiles','marketplace_products','marketplace_product_media',
 'marketplace_cart_items','marketplace_orders','marketplace_order_items','marketplace_payment_events',
 'marketplace_refunds','marketplace_disputes','marketplace_seller_settlements',
 'marketplace_affiliate_partnerships','marketplace_affiliate_commissions','marketplace_content_product_tags',
 'marketplace_advertiser_accounts','marketplace_ad_campaigns','marketplace_ad_creatives','marketplace_ad_events'
]){
 assert.match(migration,new RegExp('create table if not exists public\\.'+table+'\\b'),table+' table is missing')
 assert.match(migration,new RegExp('alter table public\\.'+table+' enable row level security'),table+' must enable RLS')
}
for(const rpc of [
 'marketplace_upsert_seller_profile','marketplace_save_product','marketplace_add_to_cart','marketplace_create_order',
 'marketplace_set_provider_order','marketplace_capture_order','marketplace_request_refund','marketplace_open_dispute',
 'marketplace_seller_update_fulfillment','marketplace_create_affiliate_partnership','marketplace_tag_product',
 'marketplace_submit_ad_campaign','marketplace_create_ad_creative','marketplace_is_public_seller','marketplace_is_public_product','marketplace_is_public_ad_media','marketplace_get_sponsored_ads','marketplace_get_campaign_analytics',
 'marketplace_record_ad_event','marketplace_admin_review_seller','marketplace_admin_review_advertiser',
 'marketplace_admin_review_campaign','marketplace_admin_review_refund','marketplace_admin_resolve_dispute',
 'marketplace_admin_settlement_paid','marketplace_admin_activate_campaign','marketplace_expire_order_reservations'
]){
 assert.match(migration,new RegExp('function public\\.'+rpc+'\\b'),rpc+' RPC is missing')
}
assert.equal((migration.match(/as \$\$/g)||[]).length,(migration.match(/\$\$;/g)||[]).length,'PL/pgSQL dollar-quote delimiters must be balanced')
assert.doesNotMatch(migration,/as \$(?!\$)/,'malformed SQL function delimiter found')
assert.doesNotMatch(migration,/auth\.role\(\)/,'deprecated auth.role() check found')
assert.match(migration,/reserved_quantity[\s\S]*?for update/i,'checkout must reserve inventory under row locks')
assert.match(migration,/p_amount is distinct from v_order\.total_amount/i,'payment capture must verify exact server-calculated amount')
assert.match(migration,/unique\(provider,payment_environment,provider_event_id\)/i,'PayPal webhook event IDs must be unique')
assert.match(migration,/affiliate_commission/i,'seller and affiliate settlement ledger is missing')
assert.match(migration,/disclosure_label text not null default 'Sponsored'/i,'ad creatives must carry sponsored disclosure')
assert.match(migration,/live_ranking_age_verification av where av\.user_id=auth\.uid\(\) and av\.is_eligible=true/i,'sponsored delivery must require verified adult eligibility')
assert.match(migration,/daily_budget/i,'daily ad budget enforcement is missing')
assert.match(migration,/create or replace view public\.marketplace_public_products/i,'public products must use a safe projection')
assert.match(migration,/create or replace view public\.marketplace_public_seller_profiles/i,'public seller profiles must use a safe projection')
const sellerView=migration.slice(migration.indexOf('create or replace view public.marketplace_public_seller_profiles'),migration.indexOf('create or replace view public.marketplace_public_products'))
assert.doesNotMatch(sellerView,/paypal_email|payout/i,'seller payout contact data must not be public')
assert.match(migration,/billing_model in \('cpm','cpc'\)/i,'ad billing model is missing')
assert.match(migration,/create policy marketplace_media_upload_verified_seller/i,'private seller media upload policy is missing')
assert.match(migration,/create policy marketplace_media_upload_verified_advertiser/i,'private advertiser media upload policy is missing')
assert.match(migration,/bucket_id='tikora-marketplace-media'/i,'private marketplace media bucket is missing')
assert.match(migration,/revoke all on function public\.marketplace_capture_order[\s\S]*?from public,anon,authenticated/i,'payment capture RPC must not be callable by clients')
assert.match(migration,/grant execute on function public\.marketplace_capture_order[\s\S]*?to service_role/i,'payment capture RPC must be service-role only')
for(const fn of ['paypal-marketplace-create-order','paypal-marketplace-capture-order','paypal-marketplace-webhook','paypal-marketplace-refund','paypal-marketplace-payout','marketplace-ad-event']){
 readFileSync('supabase/functions/'+fn+'/index.ts','utf8')
 assert.ok(config.includes('[functions.'+fn+']'),fn+' must be configured')
}
const checkout=readFileSync('supabase/functions/paypal-marketplace-create-order/index.ts','utf8')
const capture=readFileSync('supabase/functions/paypal-marketplace-capture-order/index.ts','utf8')
const webhook=readFileSync('supabase/functions/paypal-marketplace-webhook/index.ts','utf8')
const refund=readFileSync('supabase/functions/paypal-marketplace-refund/index.ts','utf8')
const payout=readFileSync('supabase/functions/paypal-marketplace-payout/index.ts','utf8')
assert.match(checkout,/order\.total_amount/,'PayPal amount must come from database order')
assert.match(capture,/validCurrencyAmount/,'capture must reconcile provider amount and currency')
assert.match(capture,/marketplace_capture_order/,'capture must reconcile order via privileged RPC')
assert.match(webhook,/verifyPayPalWebhook/,'PayPal webhooks must verify provider signatures')
assert.match(webhook,/PAYPAL_LIVE_MARKETPLACE_WEBHOOK_ID/,'marketplace must use its own PayPal webhook ID')
assert.match(webhook,/processing_status==='processed'/,'webhook retries must be idempotent')
assert.match(refund,/v2\/payments\/captures/,'refund must use original PayPal capture')
assert.match(payout,/v1\/payments\/payouts/,'seller payout must use PayPal Payouts API')
assert.match(payout,/PayPal-Request-Id/,'seller payouts must use provider idempotency')
assert.match(marketplace,/marketplace_public_products/,'marketplace discovery must use the safe public product view')
assert.match(marketplace,/marketplace_create_order/,'buyer checkout must create server-calculated order')
assert.match(marketplace,/paypal-marketplace-create-order/,'buyer checkout must use server PayPal order creation')
assert.match(marketplace,/paypal-marketplace-capture-order/,'buyer checkout must confirm payment server-side')
assert.match(marketplace,/marketplace_get_sponsored_ads/,'marketplace must render approved sponsored content')
assert.match(marketplace,/disclosure_label/,'sponsored placements must show a disclosure label')
assert.match(marketplace,/marketplace_tag_product/,'social posts and LIVE product tagging must use an RPC')
assert.match(marketplace,/marketplace_create_ad_creative/,'advertisers must be able to submit a creative')
assert.match(marketplace,/uploadAdMedia/,'advertisers must be able to upload creative media')
assert.match(marketplace,/marketplace_seller_update_fulfillment/,'seller order tracking must use server validation')
assert.match(admin,/marketplace_admin_review_seller/,'seller review must be available to admins')
assert.match(admin,/marketplace_admin_review_campaign/,'advertising review must be available to admins')
assert.match(admin,/paypal-marketplace-payout/,'seller payout control must call PayPal')
assert.match(admin,/marketplace_admin_resolve_dispute/,'dispute resolution must be available to admins')
assert.match(app,/Phase14Marketplace/,'Marketplace must be routed in the app')
assert.match(app,/id: 'marketplace'/,'Marketplace must be present in navigation')
assert.match(admin,/Phase14CommerceAdmin/,'Admin Centre must expose commerce controls')
console.log('Phase 14 marketplace, payment integrity, seller settlement, affiliate, advertising and disclosure checks passed.')
