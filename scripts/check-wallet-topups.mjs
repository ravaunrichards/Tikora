import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = (path) => readFileSync(resolve(root, path), 'utf8');
const app = read('src/WalletTopUp.tsx');
const mainApp = read('src/App.tsx');
const migration = read('supabase/migrations/021_Wallet_Topups.sql');
const dualMigration = read('supabase/migrations/076_PayPal_Dual_Environment.sql');
const createOrder = read('supabase/functions/paypal-create-order/index.ts');
const captureOrder = read('supabase/functions/paypal-capture-order/index.ts');
const webhook = read('supabase/functions/paypal-webhook/index.ts');
const paypalShared = read('supabase/functions/_shared/paypal.ts');
const packageJson = JSON.parse(read('package.json'));
const apiClient = read('src/lib/api.ts');
const adminPanel = read('src/WalletPackagesAdmin.tsx');
const merchantAdmin = read('src/PaymentMerchantAdmin.tsx');
const adminCentre = read('src/AdminCentre.tsx');
const adminMigration = read('supabase/migrations/049_Wallet_Package_Management.sql');
const workflow = read('.github/workflows/ci.yml');
const migrationFiles = readdirSync(resolve(root, 'supabase/migrations')).filter((name) => name.endsWith('.sql'));

const checks = [
  ['Recharge screen names the wallet purchase action clearly', /Recharge &(?:amp; )? ?get coins/.test(app) && /Get Tikora coins/.test(app) && /Pay with PayPal/.test(app)],
  ['coin package catalogue uses authenticated Supabase read independently of Render gateway configuration', apiClient.indexOf("if (path === '/v1/commerce/coin-packages')") > 0 && apiClient.indexOf("if (path === '/v1/commerce/coin-packages')") < apiClient.indexOf('if (!apiBase || !apiEnabled)') && /\.from\('wallet_topup_packages'\)[\s\S]*?\.eq\('active', true\)/.test(apiClient)],
  ['wallet cannot mint offline demo coins or show a preview balance', mainApp.includes("const [coinBalance, setCoinBalance] = useState<number>(0)") && !/addDemoCoins|Add 1,000 preview coins|Not enough preview coins/.test(mainApp) && !/onAddPreviewCoins|Add 1,000 preview coins|Offline preview wallet/.test(app)],
  ['gift sending requires a real authenticated Supabase wallet', mainApp.includes('if (supabase && session)') && mainApp.includes('Offline gifts and preview coin balances are disabled')],
  ['only active, positive-value server packages can be selected', (/\.eq\('active', true\)/.test(app) || /\.eq\('active', true\)/.test(apiClient)) && /Number\.isFinite\(row\.coins\) && row\.coins > 0/.test(app) && /Number\.isFinite\(row\.amount\) && row\.amount > 0/.test(app)],
  ['the browser sends only a package ID or custom coin quantity plus an idempotency request ID', /packageId: selectedPackage!\.id/.test(app) && /customCoins: customCoinQuantity/.test(app) && /requestId: crypto\.randomUUID\(\)/.test(app) && !/body:\s*\{[^}]*\b(amount|currency_code)\s*:/.test(app)],
  ['recent order history is restricted to the signed-in user and latest ten', /from\('wallet_topup_orders'\)[\s\S]*?\.eq\('user_id', session!\.user\.id\)[\s\S]*?\.order\('created_at', \{ ascending: false \}\)[\s\S]*?\.limit\(10\)/.test(app)],
  ['history shows coin quantity, amount, creation date and order state', /order\.coins\.toLocaleString\(\)[\s\S]*?formatHistoryDate\(order\.created_at\)[\s\S]*?formatMoney\(order\.amount, order\.currency_code\)[\s\S]*?topUpStatusLabel\(order\.status\)/.test(app)],
  ['history distinguishes pending, completed, failed and cancelled orders', /case 'created': return 'Pending'/i.test(app) && /case 'completed': return 'Completed'/i.test(app) && /case 'failed': return 'Failed'/i.test(app) && /case 'cancelled': return 'Cancelled'/i.test(app)],
  ['history refreshes after PayPal capture returns', /setHistoryRefreshKey\(\(current\) => current \+ 1\)/.test(app)],
  ['new package rows remain inactive until explicitly approved', /active boolean not null default false/i.test(migration) && !/insert into public\.wallet_topup_packages/i.test(migration)],
  ['authenticated clients can read active packages but cannot write packages', /using \(active = true\)/i.test(migration) && /revoke all on public\.wallet_topup_packages from anon, authenticated/i.test(migration)],
  ['authenticated clients can read only their own top-up orders', /using \(user_id = \(select auth\.uid\(\)\)\)/i.test(migration) && /revoke all on public\.wallet_topup_orders from anon, authenticated/i.test(migration)],
  ['PayPal credentials are validated before a local checkout order is inserted', createOrder.indexOf('const config = getPayPalConfig(paymentEnvironment)') < createOrder.indexOf(".insert({") && createOrder.includes('prevents failed configuration checks from leaving orphaned pending orders')],
  ['missing PayPal credentials are reported by variable name while official API hosts are derived per environment', /PAYPAL_CLIENT_ID/.test(paypalShared) && /PAYPAL_CLIENT_SECRET/.test(paypalShared) && /Supabase Edge Function secrets/.test(paypalShared) && /const apiBase = expectedApiBase/.test(paypalShared) && !/Deno\.env\.get\([^)]*API_BASE/.test(paypalShared)],
  ['PayPal configuration failures return a generic customer-safe 503 without exposing provider environment details', createOrder.includes("message.includes('is not fully configured:')") && createOrder.includes('Secure checkout is temporarily unavailable. Please contact Tikora support.') && !createOrder.includes('return jsonResponse({ error: message }, 503)')],
  ['server validates an active package and snapshots its price', /\.eq\('active', true\)/.test(createOrder) && /coins: selectedPackage\.coins[\s\S]*amount: selectedPackage\.amount[\s\S]*currency_code: selectedPackage\.currency_code/.test(createOrder)],
  ['server-side capture verifies amount and currency before credit', /validCurrencyAmount\(capture\.amount\?\.value, capture\.amount\?\.currency_code/.test(captureOrder) && /credit_tikora_wallet_topup/.test(captureOrder)],
  ['webhook verifies PayPal signature and amount before credit', /verifyPayPalWebhook\(/.test(webhook) && /validCurrencyAmount\(resource\.amount\?\.value, resource\.amount\?\.currency_code/.test(webhook) && /credit_tikora_wallet_topup/.test(webhook)],
  ['PayPal webhook verification checks the provider verification result', /verification_status === 'SUCCESS'/.test(paypalShared)],
  ['wallet credit is atomic and idempotent under an order row lock', /where id = p_order_id\s+for update/i.test(migration) && /if v_order\.status = 'completed'/i.test(migration) && /insert into public\.wallet_transactions/i.test(migration)],
  ['only the trusted service role can execute wallet credit', /revoke all on function public\.credit_tikora_wallet_topup\(uuid, text\) from public, anon, authenticated/i.test(migration) && /grant execute on function public\.credit_tikora_wallet_topup\(uuid, text\) to service_role/i.test(migration)],
  ['administrator package manager is connected to protected package RPCs', /admin_list_wallet_topup_packages/.test(adminPanel) && /admin_save_wallet_topup_package/.test(adminPanel) && /require_tikora_admin/.test(adminMigration)],
  ['custom pricing can only be changed through administrator RPC and is audited', /admin_save_wallet_topup_settings/.test(adminPanel) && /wallet_custom_pricing_updated/.test(adminMigration)],
  ['custom checkout price is calculated server-side from the configured rate and limits', /body\.customCoins/.test(createOrder) && /price_per_coin/.test(createOrder) && /min_custom_coins/.test(createOrder) && /max_custom_coins/.test(createOrder) && /Math\.round\(coins \* Number\(settings\.price_per_coin\) \* 100\)/.test(createOrder)],
  ['custom orders snapshot amount and may omit the fixed package reference', /alter column package_id drop not null/i.test(adminMigration) && /package_id: selectedPackage\.id/.test(createOrder)],
  ['Recharge regression test is wired into npm scripts and pull-request CI', packageJson.scripts['check:wallet-topups'] === 'node scripts/check-wallet-topups.mjs' && workflow.includes('npm run check:wallet-topups')],
  ['there is only one wallet top-up migration and no duplicate wallet ledger', migrationFiles.filter((name) => /wallet_topups/i.test(name)).length === 1 && !/create table if not exists public\.(wallets|wallet_transactions|gift_events)/i.test(migration)],
  ['custom recharge offers suggested quantities only within the administrator-configured range', /customQuickAmounts = \[100, 500, 1000, 5000, 10000, 25000\]/.test(app) && /customQuickAmounts\.map\(\(amount\)/.test(app) && /setCustomCoins\(String\(amount\)\)/.test(app)],
  ['PayPal wallet checkout is a dedicated approval redirect, not a card-entry form', !/CardFields|tikora-card-name|tikora-card-number|tikora-card-expiry|tikora-card-cvv|wallet-card-entry/.test(app) && /Pay with PayPal/.test(app) && /checkoutMode: 'redirect'/.test(app) && /window\.location\.assign\(approvalUrl\.toString\(\)\)/.test(app)],
  ['PayPal redirect URLs are validated and restricted to official live or sandbox approval hosts', /new URL\(data\.approvalUrl\)/.test(app) && /www\.paypal\.com/.test(app) && /www\.sandbox\.paypal\.com/.test(app) && /approvalUrl\.protocol !== 'https:'/.test(app)],
  ['PayPal wallet orders cannot switch to a card checkout mode', !/checkoutMode/.test(createOrder) && !/GUEST_CHECKOUT/.test(createOrder) && /payment_source:\s*\{[\s\S]*?paypal:\s*\{[\s\S]*?landing_page: 'LOGIN'/.test(createOrder) && /approvalUrl: approval\.href/.test(createOrder)],
  ['PayPal wallet checkout no longer loads or renders PayPal Card Fields', !/paypal-public-config/.test(app) && !/CardFields|clientToken|tikora-card-name|tikora-card-number|tikora-card-expiry|tikora-card-cvv/.test(app)],
  ['merchant settings expose separate Primary, Backup and Custom sections', /<h3>Primary merchant<\/h3>/.test(merchantAdmin) && /<h3>Backup merchant<\/h3>/.test(merchantAdmin) && /<h3>Custom merchant<\/h3>/.test(merchantAdmin) && /backup_merchant/.test(merchantAdmin) && /custom_merchant_name/.test(merchantAdmin)],
  ['payment merchant configuration remains restricted to the Super Admin area', /tab === 'payments' && role === 'super_admin' && <PaymentMerchantAdmin/.test(adminCentre)],
  ['PayPal Live customer orders require a verified and enabled merchant record', /paymentEnvironment === 'live'[\s\S]*?\.from\('payment_provider_activation'\)[\s\S]*?activation\.enabled !== true[\s\S]*?activation\.activation_status !== 'verified'[\s\S]*?activation\.credentials_configured !== true[\s\S]*?activation\.last_test_status !== 'passed'[\s\S]*?!activation\.verified_at/.test(createOrder)],
  ['PayPal public client configuration is authenticated and never exposes merchant secrets', (/paypal-public-config/.test(app) || /paypal-public-config/.test(apiClient)) && /auth\.getUser\(\)/.test(read('supabase/functions/paypal-public-config/index.ts')) && /getPayPalConfig\(environment\)/.test(read('supabase/functions/paypal-public-config/index.ts')) && /clientToken/.test(read('supabase/functions/paypal-public-config/index.ts')) && !/PAYPAL_CLIENT_SECRET/.test(read('supabase/functions/paypal-public-config/index.ts'))],
  ['wallet top-up orders persist a constrained LIVE or SANDBOX environment with legacy orders defaulting to LIVE', /payment_environment text not null default 'live'/i.test(read('supabase/migrations/076_PayPal_Dual_Environment.sql')) && /check \(payment_environment in \('live', 'sandbox'\)\)/i.test(read('supabase/migrations/076_PayPal_Dual_Environment.sql'))],
  ['PayPal shared config isolates credentials and exact API hosts per environment', /environment === 'sandbox' \? 'PAYPAL_SANDBOX' : 'PAYPAL_LIVE'/.test(paypalShared) && /https:\/\/api-m\.sandbox\.paypal\.com/.test(paypalShared) && /https:\/\/api-m\.paypal\.com/.test(paypalShared)],
  ['omitted payment environment defaults to LIVE for order creation and card configuration', /body\.paymentEnvironment \?\? 'live'/.test(createOrder) && /body\?\.paymentEnvironment \?\? 'live'/.test(read('supabase/functions/paypal-public-config/index.ts'))],
  ['Sandbox order creation is authorized server-side through the Tikora admin RPC', /paymentEnvironment === 'sandbox'[\s\S]*?rpc\('is_tikora_admin'\)[\s\S]*?403/.test(createOrder) && /payment_environment: paymentEnvironment/.test(createOrder)],
  ['PayPal capture selects credentials from the stored order environment, never client input', /order\.payment_environment === 'sandbox'[\s\S]*?getPayPalConfig\(environment\)/.test(captureOrder)],
  ['LIVE and SANDBOX webhooks verify with their own webhook secrets and reject cross-environment orders', /getPayPalConfig\('live', true\)/.test(webhook) && /payment_environment \?\? 'live'\) !== 'live'/.test(webhook) && /getPayPalConfig\('sandbox', true\)/.test(read('supabase/functions/paypal-webhook-sandbox/index.ts')) && /payment_environment \?\? 'live'\) !== 'sandbox'/.test(read('supabase/functions/paypal-webhook-sandbox/index.ts'))],
  ['regular users are forced to LIVE checkout in the frontend without an environment selector', app.includes("const effectivePaymentEnvironment = isTikoraAdmin ? paymentEnvironment : 'live'") && app.includes('isTikoraAdmin && <label className="wallet-payment-environment"') && app.includes('paymentEnvironment: effectivePaymentEnvironment')],
  ['regular users do not see Sandbox labels in recharge history', app.includes("isTikoraAdmin && order.payment_environment === 'sandbox'")],
  ['customer-facing PayPal public config never returns provider setup diagnostics', read('supabase/functions/paypal-public-config/index.ts').includes('Secure card checkout is currently unavailable. Please use PayPal checkout or contact Tikora support.') && !read('supabase/functions/paypal-public-config/index.ts').includes('error: message')],
  ['wallet exposes Sandbox selection only to admins and omits card processing entirely', app.includes("supabase.rpc('is_tikora_admin')") && app.includes('isTikoraAdmin && <label className="wallet-payment-environment"') && !/CardFields|wallet-card-entry|tikora-card-name|tikora-card-number|tikora-card-expiry|tikora-card-cvv/.test(app) && app.includes('paymentEnvironment: effectivePaymentEnvironment')],
  ['Sandbox credits are isolated in a separate admin test wallet and never touch production wallet tables', /wallet_sandbox_balances/.test(dualMigration) && /wallet_sandbox_transactions/.test(dualMigration) && /if v_order\.payment_environment = 'sandbox' then[\s\S]*?insert into public\.wallet_sandbox_transactions[\s\S]*?else\s+update public\.wallets/i.test(dualMigration) && /wallet_sandbox_balances/.test(captureOrder)],
  ['Sandbox wallet balance endpoint authenticates users and enforces Tikora admin access', /auth\.getUser\(\)/.test(read('supabase/functions/paypal-sandbox-wallet/index.ts')) && /rpc\('is_tikora_admin'\)/.test(read('supabase/functions/paypal-sandbox-wallet/index.ts')) && /wallet_sandbox_balances/.test(read('supabase/functions/paypal-sandbox-wallet/index.ts'))],
  ['Sandbox success updates only the separate test balance without changing the LIVE wallet balance', /setSandboxCoinBalance\(balance\)/.test(app) && /Your LIVE wallet was not changed/.test(app) && /onBalanceUpdated\(Number\(data\.coins\)\)/.test(app) && /else if \(data\.paymentEnvironment === 'sandbox'\)[\s\S]*?setSandboxCoinBalance\(balance\)[\s\S]*?else \{\s*onBalanceUpdated/.test(app)],
  ['native app checkout never redirects virtual-currency purchases to PayPal', /Capacitor\.isNativePlatform\(\)/.test(app) && /nativeStoreBillingRequired \|\| !session/.test(app) && /No payment will be redirected to PayPal from this app/.test(app) && /Coin purchases are temporarily unavailable in this installed app/.test(app)],

];

let failed = false;
for (const [label, passed] of checks) {
  if (passed) console.log('PASS ' + label);
  else {
    failed = true;
    console.error('FAIL ' + label);
  }
}

assert(migrationFiles.includes('021_Wallet_Topups.sql'), 'wallet top-up migration 021 must remain present');
if (failed) process.exit(1);
console.log('Verified ' + checks.length + ' Recharge, history, payment-security and no-duplication invariants.');
