import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const migration = await readFile(
  new URL('../supabase/migrations/20261221002900_phase9_wallet_gift_financial_integrity.sql', import.meta.url),
  'utf8',
)
const reversalMigration = await readFile(
  new URL('../supabase/migrations/20261221003000_phase9_wallet_refund_coin_reversal.sql', import.meta.url),
  'utf8',
)
const sandboxReversalMigration = await readFile(
  new URL('../supabase/migrations/20261221003200_phase9_sandbox_reversal_support.sql', import.meta.url),
  'utf8',
)
const hardeningMigration = await readFile(
  new URL('../supabase/migrations/20261221003100_phase9_reversal_idempotency_hardening.sql', import.meta.url),
  'utf8',
)
const webhook = await readFile(
  new URL('../supabase/functions/_shared/paypal-wallet-webhook.ts', import.meta.url),
  'utf8',
)
const walletUi = await readFile(new URL('../src/WalletTopUp.tsx', import.meta.url), 'utf8')
const giftStudio = await readFile(new URL('../src/GiftAnimationStudio.tsx', import.meta.url), 'utf8')
const giftGallery = await readFile(new URL('../src/App.tsx', import.meta.url), 'utf8')
const giftCatalogue = await readFile(new URL('../src/GiftGallery.tsx', import.meta.url), 'utf8')

test('Phase 9 preserves existing total coin balances while separating wallet buckets', () => {
  assert.match(migration, /purchased_coins bigint not null default 0/)
  assert.match(migration, /promotional_coins bigint not null default 0/)
  assert.match(migration, /set purchased_coins = coins,\s*promotional_coins = 0/)
  assert.match(migration, /coins = purchased_coins \+ promotional_coins/)
})

test('legacy wallet balance mutations reconcile buckets and spend promotional coins first', () => {
  assert.match(migration, /create or replace function public\.tikora_reconcile_wallet_buckets/)
  assert.match(migration, /v_promotional_spend := least\(new\.promotional_coins, abs\(v_delta\)\)/)
  assert.match(migration, /before insert or update of coins, purchased_coins, promotional_coins/)
})

test('wallet ledger writes automatically produce financial audit records', () => {
  assert.match(migration, /create or replace function public\.record_tikora_wallet_financial_audit/)
  assert.match(migration, /after insert on public\.wallet_transactions/)
  assert.match(migration, /wallet_financial_audit_idempotency_uidx/)
})

test('payment event and financial case records enforce provider-level idempotency', () => {
  assert.match(migration, /unique\(provider, payment_environment, provider_event_id\)/)
  assert.match(migration, /unique\(provider, payment_environment, provider_case_id\)/)
  assert.match(migration, /payload_sha256 text not null check/)
})

test('wallet ledger cannot be directly mutated by client roles', () => {
  assert.match(migration, /revoke insert, update, delete on public\.wallet_transactions from anon, authenticated/)
  assert.match(migration, /grant select on public\.wallet_transactions to authenticated/)
})

test('promotional grants are admin-gated, bounded and idempotent by user and amount', () => {
  assert.match(migration, /public\.credit_tikora_promotional_coins/)
  assert.match(migration, /perform public\.require_tikora_admin\(\)/)
  assert.match(migration, /Idempotency key was already used for a different credit/)
  assert.match(migration, /unique index if not exists wallet_transactions_idempotency_key_uidx/)
})

test('gift favourites are owner-scoped and gift studio assets are HTTPS-only', () => {
  assert.match(migration, /users manage their own gift favorites/)
  assert.match(migration, /status = 'published'/)
  assert.match(migration, /asset_url ~ '\^https:\/\//)
  assert.match(migration, /admin_save_gift_asset/)
})

test('PayPal webhooks verify signatures before processing and record deduplicated events', () => {
  assert.ok(webhook.indexOf('verifyPayPalWebhook') < webhook.indexOf("from('wallet_payment_events')"))
  assert.match(migration, /unique\(provider, payment_environment, provider_event_id\)/)
  assert.match(migration, /processing_started_at timestamptz/)
})

test('PayPal webhooks only credit completed captures after order and amount matching', () => {
  assert.match(webhook, /eventType === 'PAYMENT.CAPTURE.COMPLETED'/)
  assert.match(webhook, /resource.status !== 'COMPLETED'/)
  assert.match(webhook, /validCurrencyAmount/)
  assert.match(webhook, /credit_tikora_wallet_topup/)
  assert.match(webhook, /processing_status === 'processed'/)
  assert.match(webhook, /processing_started_at/)
  assert.match(webhook, /provider retry is required/)
})

test('refund, reversal and dispute notifications are stored as auditable cases', () => {
  assert.match(webhook, /PAYMENT.CAPTURE.REFUNDED/)
  assert.match(webhook, /PAYMENT.CAPTURE.REVERSED/)
  assert.match(webhook, /CUSTOMER.DISPUTE\./)
  assert.match(webhook, /wallet_financial_cases/)
  assert.match(webhook, /wallet_financial_audit/)
})

test('financial cases are admin-readable and admin status changes are audited', () => {
  assert.match(migration, /admins can inspect wallet financial cases/)
  assert.match(migration, /admin_update_wallet_financial_case/)
  assert.match(migration, /financial_case_/)
})

test('wallet UI displays separate purchased and promotional balances', () => {
  assert.match(walletUi, /purchased_coins,promotional_coins/)
  assert.match(walletUi, /Purchased/)
  assert.match(walletUi, /Promotional/)
})

test('gift animation studio and cross-device favourites are wired to secure database operations', () => {
  assert.match(giftStudio, /admin_save_gift_asset/)
  assert.match(giftStudio, /https:\/\//)
  assert.match(giftGallery, /wallet_gift_favorites/)
})

test('published gift animation assets are loaded and rendered during LIVE celebrations', () => {
  assert.match(giftGallery, /from\('gift_assets' as any\)/)
  assert.match(giftGallery, /status', 'published'/)
  assert.match(giftGallery, /animationUrl/)
  assert.match(giftGallery, /gift-celebration-media/)
})

test('gift catalogue persists favourites and recently sent items', () => {
  assert.match(giftGallery, /tikora\.recentGiftIds/)
  assert.match(giftGallery, /setRecentGiftIds/)
  assert.match(giftCatalogue, /recentGiftIds/)
  assert.match(giftCatalogue, /Recently sent/)
})

test('confirmed refunds and chargebacks reverse coins idempotently and record any debt', () => {
  assert.match(reversalMigration, /create table if not exists public\.wallet_coin_reversal_debts/)
  assert.match(reversalMigration, /create table if not exists public\.wallet_reversal_events/)
  assert.match(reversalMigration, /unique\(case_id\)/)
  assert.match(reversalMigration, /public\.reverse_tikora_wallet_topup/)
  assert.match(reversalMigration, /v_take_purchased/)
  assert.match(reversalMigration, /v_take_promotional/)
  assert.match(reversalMigration, /v_debt/)
  assert.match(reversalMigration, /outstanding_coins = outstanding_coins - v_repay/)
  assert.match(webhook, /confirmedReversal/)
  assert.match(webhook, /reverse_tikora_wallet_topup/)
})

test('PayPal event identifiers cannot be replayed with altered payloads', () => {
  assert.match(webhook, /payload_sha256/)
  assert.match(webhook, /reused with a different payload/)
  assert.match(reversalMigration, /where case_id = p_case_id/)
  assert.match(hardeningMigration, /Reversal event ID was already used for a different case or order/)
})

test('sandbox refunds reverse only sandbox balances and never create real-wallet debt', () => {
  assert.match(sandboxReversalMigration, /payment_environment = 'sandbox'/)
  assert.match(sandboxReversalMigration, /wallet_sandbox_balances/)
  assert.match(sandboxReversalMigration, /coins = coins - v_reverse/)
  assert.match(sandboxReversalMigration, /-- Sandbox balances never create real-wallet debt/)
  assert.match(sandboxReversalMigration, /if v_order\.payment_environment = 'live' then/)
  assert.doesNotMatch(sandboxReversalMigration, /wallet_coin_reversal_debts\([^)]*sandbox/i)
})
