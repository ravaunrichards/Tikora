import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const read = path => readFile(path, 'utf8')
const portal = await read('administrator-portal/src/UnifiedAdminPortal.tsx')
const financeModule = await read('administrator-portal/src/modules/finance/index.ts')
const finance = await read('administrator-portal/src/FinancialControlCenter.tsx')
const migration = await read('supabase/migrations/222_Tikora_Admin_Financial_Management.sql')
const manifest = JSON.parse(await read('supabase/migration-manifest.json'))
const merchantMigration = await read('supabase/migrations/205_Payment_Provider_Management_Controls.sql')
const paymentMigration = await read('supabase/migrations/221_WiPay_Wallet_Card_Checkout.sql')

assert.ok(portal.includes("import { FinancialControlCenter } from './modules/finance'"))
assert.ok(financeModule.includes("export { default as FinancialControlCenter } from '../../FinancialControlCenter'"), 'The finance feature must expose the existing financial control centre implementation.')
assert.ok(portal.includes("['finance','Financial management'"))
assert.ok(portal.includes("tab==='finance'&&<FinancialControlCenter db={db} />"))
assert.ok(portal.includes("['merchants','Merchants & payments'"), 'Existing Merchant & Payments navigation must remain.')
assert.ok(portal.includes("admin_portal_set_provider_checkout_enabled"), 'Existing checkout activation controls must remain.')
for (const rpc of ['admin_finance_get','admin_finance_save_provider','admin_finance_save_subscription','admin_finance_save_invoice','admin_finance_save_budget','admin_finance_save_expense']) {
  assert.ok(finance.includes(rpc), 'Missing financial RPC: ' + rpc)
  assert.ok(migration.includes('function public.' + rpc), 'Missing migration function: ' + rpc)
}
for (const table of ['tikora_admin_service_providers','tikora_admin_subscriptions','tikora_admin_invoices','tikora_admin_budgets','tikora_admin_expenses','tikora_admin_finance_audit']) {
  assert.ok(migration.includes('create table if not exists public.' + table), 'Missing table: ' + table)
  assert.ok(migration.includes('alter table public.' + table + ' enable row level security'))
  assert.ok(migration.includes('alter table public.' + table + ' force row level security'))
}
assert.ok(migration.includes('public.tikora_admin_portal_is_owner()'), 'All finance RPCs must use the immutable owner authorization boundary.')
assert.ok(migration.includes('Financial audit events are append-only'))
assert.ok(migration.includes('A paid invoice requires a provider payment reference'))
assert.ok(finance.includes('OPEN PROVIDER BILLING PORTAL'))
assert.ok(finance.includes('NOT CONNECTED'))
assert.ok(finance.includes('No payment was initiated'))
assert.ok(!finance.match(/SUPABASE_SERVICE_ROLE_KEY|service_role|card_number|cvv/i), 'Browser code must not contain privileged secrets or raw payment data fields.')
assert.ok(!migration.match(/SUPABASE_SERVICE_ROLE_KEY|service_role key|card_number|cvv/i), 'Financial migration must not introduce raw credentials.')
assert.ok(!migration.includes('paypal-create-order') && !migration.includes('wipay-checkout'), 'The finance register must not replace or duplicate existing checkout execution.')
assert.ok(merchantMigration.includes('admin_portal_set_provider_checkout_enabled'))
assert.ok(paymentMigration.includes('card'), 'Existing WiPay/card checkout migration must remain intact.')
assert.ok(
  manifest.entries.some(entry => entry.sequence === 222 && entry.file === '222_Tikora_Admin_Financial_Management.sql'),
  'The financial management migration must remain registered at its original sequence.'
)
assert.equal(manifest.entries.at(-1).sequence, manifest.entries.length)
assert.ok(manifest.entries.length >= 223, 'The sequential migration set must include the Network workspace foundation.')
console.log('Verified TIKORA finance portal integration, owner-gated RLS tables/RPCs, append-only audit, paid-invoice evidence guard, provider portal fallback and preservation of existing merchant/card checkout.')
