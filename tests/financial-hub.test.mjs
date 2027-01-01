import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = (path) => readFile(new URL('../' + path, import.meta.url), 'utf8');

test('TIKORA Financial customer hub and product-interest workflow remain integrated', async () => {
  const [hub, movement, app, admin, leads, migration] = await Promise.all([
    read('src/FinancialProductsHub.tsx'),
    read('src/MoneyMovementCenter.tsx'),
    read('src/App.tsx'),
    read('administrator-portal/src/UnifiedAdminPortal.tsx'),
    read('administrator-portal/src/FinancialInterestLeads.tsx'),
    read('supabase/migrations/254_Tikora_Financial_Hub_And_Interest_Leads.sql'),
  ]);

  for (const item of ['Send & Receive','Tap to Pay','Bill Payments','Jamaica Prepaid Mobile Top-up','Motor Insurance','Accident Medical Coverage','Investment Market','Auto Loans','Mortgage','Credit Cards','Savings & Chequing Accounts','Physical & Digital Cards','Card Replacement','Give Us Your Opinion','healthy financial habits from a young age','TIKORA Rewards','Refer & Earn','TIKORA Loyalty','TIKORA Shopping Destination']) {
    assert.ok(hub.includes(item), 'missing Financial feature: ' + item);
  }
  assert.ok(movement.includes("useState<PayHarborTab>('products')"));
  assert.ok(movement.includes('<FinancialProductsHub'));
  assert.ok(app.includes("label: 'TIKORA Financial'"));
  assert.ok(admin.includes("['financial-leads','Financial interest leads'"));
  assert.ok(admin.includes("<FinancialInterestLeads db={db} />"));
  assert.ok(leads.includes("from('tikora_financial_interest_leads')"));
  assert.ok(leads.includes('consent_to_contact'));
  assert.ok(migration.includes('user_id = (select auth.uid())'));
  assert.ok(migration.includes('public.is_tikora_admin()'));
  assert.ok(migration.includes('tikora_financial_interest_lead_events'));
  assert.ok(migration.includes('one_open_lead_per_product'));
  for (const key of ["tap-to-pay","bill-payments","jamaica-mobile-topup","motor-insurance","accident-medical-coverage","savings-account","investment-market","personal-loan","auto-loan","mortgage","credit-card","bank-accounts","physical-digital-cards","card-replacement","rewards-points","refer-earn","tikora-loyalty","customer-feedback"]) assert.ok(migration.includes("'" + key + "'"), 'missing seeded financial product: ' + key);
  assert.ok(migration.includes('card data'));
  assert.ok(!hub.includes('name="TRN"'));
  assert.ok(hub.includes('Do not submit TRN'));
});
