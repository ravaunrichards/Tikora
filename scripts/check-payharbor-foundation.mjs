import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');
const customer = read('src/MoneyMovementCenter.tsx');
const customerStyles = read('src/money-movement-center.css');
const owner = read('administrator-portal/src/UnifiedAdminPortal.tsx');
const ownerPanel = read('administrator-portal/src/PayHarborOperations.tsx');
const ownerStyles = read('administrator-portal/src/payharbor-operations.css');
const packageJson = JSON.parse(read('package.json'));
const workflow = read('.github/workflows/ci.yml');
const docs = read('docs/PAYHARBOR_READINESS.md');
const admin = read('src/AdminCentre.tsx');
const merchantAdmin = read('src/PaymentMerchantAdmin.tsx');

const checks = [
  ['PayHarbor remains a full-screen authenticated TIKORA feature', /money-movement/.test(read('src/App.tsx')) && /MoneyMovementCenter session=\{session\}/.test(read('src/App.tsx'))],
  ['Customer navigation exposes overview, accounts, transfers, statements, cards and services', ['overview','accounts','transfers','statements','cards','services'].every((key) => customer.includes("id: '" + key + "'"))],
  ['Account view reads RLS-protected cash accounts for the current session', /from\('money_movement_accounts'\)[\s\S]*?select\('id,currency_code,account_status,account_type,created_at'\)/.test(customer)],
  ['Account balances are read through the existing authenticated balance RPC', /rpc\('money_movement_my_balance'/.test(customer)],
  ['The existing cash-in flow still calls the PayPal money-in create and capture functions', /paypal-money-in-create/.test(customer) && /paypal-money-in-capture/.test(customer)],
  ['The existing internal transfer flow still calls the atomic idempotent ledger RPC', /money_movement_send_internal/.test(customer) && /p_idempotency_key: crypto\.randomUUID\(\)/.test(customer)],
  ['The existing payout flow remains protected by one-use owner authorization', /admin-authorize-payout/.test(customer) && /payoutAuthorizationId/.test(customer)],
  ['Statements support search, status, currency and date filters', /historySearch/.test(customer) && /historyStatus/.test(customer) && /historyCurrency/.test(customer) && /historyFrom/.test(customer) && /historyTo/.test(customer)],
  ['Statement CSV export escapes cells and supports filtered and individual receipts', /function csvCell/.test(customer) && /downloadTransferCsv\(filteredHistory/.test(customer) && /downloadTransferCsv\(\[item\]/.test(customer)],
  ['CSV statement export is explicitly not represented as a bank-certified statement', /not bank-issued or tax-certified/.test(customer)],
  ['CSV receipts classify transfer direction relative to the current session', /function downloadTransferCsv\(rows: TransferRow\[], fileName: string, currentUserId: string\)/.test(customer) && /item\.sender_user_id === currentUserId \? 'Sent' : 'Received'/.test(customer)],
  ['Cards are gated until issuer and PCI token-vault partners exist', /Issuer partner required/.test(customer) && /PCI-compliant token vault/.test(customer)],
  ['No card number, expiration date, CVV or CVC input or field is added to PayHarbor', !/(name|id)=["'][^"']*(card[-_ ]?number|card[-_ ]?expiry|cvv|cvc|pan)[^"']*["']|type=["']password["']/.test(customer)],
  ['Bank transfers, bill payments, lending, insurance and investments remain partner-gated', ['Jamaican bank transfers','Bill payments','Personal and business loans','Insurance','Investments and capital markets'].every((label) => customer.includes(label))],
  ['Unsupported banking products are not presented as an active bank account service', /not a licensed bank account/.test(customer) && /remain unavailable until the relevant providers and regulatory approvals/.test(customer)],
  ['Owner portal has a dedicated PayHarbor Operations tab', owner.includes("['payharbor','PayHarbor operations'") && owner.includes("{tab==='payharbor'&&<PayHarborOperations db={db} />}")],
  ['Owner operations panel reads provider capability status and the existing merchant activation RPC', /from\('payment_provider_capabilities'\)/.test(ownerPanel) && /rpc\('admin_portal_list_merchants'\)/.test(ownerPanel)],
  ['Owner operations panel derives verified status from adapter, enabled, test and verification evidence', /item\.enabled && item\.adapter_available/.test(ownerPanel) && /item\.last_test_status === 'passed'/.test(ownerPanel) && /item\.verified_at/.test(ownerPanel)],
  ['Owner PayHarbor capability view is read-only and does not mutate provider or balance records', !/\\.update\\(|\\.insert\\(|\\.delete\\(|money_movement_send_internal|money_movement_account_balance/.test(ownerPanel)],
  ['Existing merchant administration remains present and unchanged in the source tree', /PaymentMerchantAdmin/.test(admin) && /Primary merchant/.test(merchantAdmin) && /Backup merchant/.test(merchantAdmin) && /Custom merchant/.test(merchantAdmin)],
  ['Customer and owner PayHarbor responsive styles are present', /payharbor-tabs/.test(customerStyles) && /@media/.test(customerStyles) && /payharbor-admin-stats/.test(ownerStyles) && /@media/.test(ownerStyles)],
  ['PayHarbor readiness document records the real implementation and partner dependencies', /External dependencies before banking launch/.test(docs) && /No new production database migration/.test(docs)],
  ['PayHarbor regression check is wired into package scripts and pull-request CI', packageJson.scripts['check:payharbor-foundation'] === 'node scripts/check-payharbor-foundation.mjs' && workflow.includes('npm run check:payharbor-foundation')],
];

let failed = false;
for (const [label, passed] of checks) {
  if (passed) console.log('PASS ' + label);
  else {
    failed = true;
    console.error('FAIL ' + label);
  }
}
assert.equal(failed, false, 'PayHarbor foundation regression checks failed.');
console.log('Verified ' + checks.length + ' PayHarbor foundation invariants.');
