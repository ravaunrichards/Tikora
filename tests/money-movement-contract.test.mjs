import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { EDGE_FUNCTION_DEPLOY_MAX_ATTEMPTS, retryTransientOperation } from '../infrastructure/rebuild-v2/scripts/render-supabase-release.mjs';

const read = (path) => readFile(new URL('../' + path, import.meta.url), 'utf8');

test('cash ledger uses immutable balanced debit and credit entries', async () => {
  const sql = await read('supabase/migrations/215_Cash_Ledger_And_Internal_Transfers.sql');
  assert.match(sql, /money_movement_ledger_entries/);
  assert.match(sql, /v_debits <> v_credits/);
  assert.match(sql, /Money movement ledger entries are immutable/);
  assert.match(sql, /order by id for update/);
});

test('internal cash transfers require settled funds and both verified profiles', async () => {
  const sql = await read('supabase/migrations/215_Cash_Ledger_And_Internal_Transfers.sql');
  assert.match(sql, /Sender is not eligible for money transfers/);
  assert.match(sql, /Recipient is not eligible for money transfers/);
  assert.match(sql, /Insufficient settled funds/);
  assert.match(sql, /money_movement_account_balance/);
  assert.match(sql, /money_movement_send_internal/);
});

test('provider cash-in cannot credit balances until a verified capability and confirmed capture', async () => {
  const sql = await read('supabase/migrations/217_Provider_Cash_In_Ledger_Posting.sql');
  const fn = sql.slice(sql.indexOf('create or replace function public.money_movement_post_confirmed_payin'));
  assert.match(fn, /auth\\.role\\(\\) <> 'service_role'/);
  assert.match(fn, /c\\.enabled and c\\.adapter_available/);
  assert.match(fn, /provider_capture_ref/);
  assert.match(fn, /status='completed'/);
});

test('PayPal cash-in and payout flags remain disabled by default in documentation', async () => {
  const docs = await read('docs/ENVIRONMENT_CONFIGURATION.md');
  assert.match(docs, /PAYPAL_LIVE_CASH_IN_ENABLED=false/);
  assert.match(docs, /PAYPAL_SANDBOX_CASH_IN_ENABLED=false/);
  assert.match(docs, /PAYPAL_LIVE_PAYOUTS_ENABLED=false/);
  assert.match(docs, /TIKORA_PAYOUT_RECIPIENT_HASH_SECRET/);
});

test('cash-in checkout validates the authenticated user and compliance before creating a provider order', async () => {
  const fn = await read('supabase/functions/paypal-money-in-create/index.ts');
  assert.match(fn, /auth\\.getUser\\(\\)/);
  assert.match(fn, /compliance_status/);
  assert.match(fn, /PAYPAL_LIVE_CASH_IN_ENABLED/);
  assert.match(fn, /money_movement_funding_intents/);
  assert.match(fn, /v2\\/checkout\\/orders/);
});

test('cash-in capture validates provider amount and currency before ledger posting', async () => {
  const fn = await read('supabase/functions/paypal-money-in-capture/index.ts');
  assert.match(fn, /Number\\(capturedAmount\\) !== Number\\(intent\\.amount\\)/);
  assert.match(fn, /capturedCurrency !== intent\\.currency_code/);
  assert.match(fn, /money_movement_post_confirmed_payin/);
});

test('PayHarbor navigation exposes the full-page money movement feature', async () => {
  const app = await read('src/App.tsx');
  const page = await read('src/MoneyMovementCenter.tsx');
  assert.match(app, /id: 'money-movement', icon: 'wallet', label: 'PayHarbor'/);
  assert.match(app, /screen === 'money-movement' &&/);
  // PayHarbor is the intentionally restored product brand; the old TIKORA Financial heading is obsolete.
  assert.ok(page.includes('<h1>PayHarbor</h1>'));
  assert.ok(page.includes('Your money. Your lifestyle. Your future.'));
  assert.match(page, /paypal-money-in-create/);
  assert.match(page, /money_movement_send_internal/);
  assert.match(page, /paypal-payout/);
});

test('PayPal payout reserves user cash and only settles or releases it through ledger finalization', async () => {
  const sql = await read('supabase/migrations/218_Payout_Ledger_Reservation_And_Settlement.sql');
  assert.match(sql, /money_movement_reserve_payout/);
  assert.match(sql, /Insufficient settled cash balance for payout/);
  assert.match(sql, /payout_hold/);
  assert.match(sql, /money_movement_finalize_payout/);
  assert.match(sql, /PayPal payout settled/);
  assert.match(sql, /PayPal payout reservation released/);
});

test('internal ledger trigger functions are not directly executable by client roles', async () => {
  const sql = await read('supabase/migrations/219_Money_Movement_Trigger_Function_Grants_Hardening.sql');
  for (const name of [
    'money_movement_reject_journal_mutation',
    'money_movement_reject_ledger_mutation',
    'money_movement_assert_journal_balanced',
  ]) {
    assert.match(sql, new RegExp(
      'revoke all on function public\\\\.' + name + '\\\\(\\\\)\\\\s+from public, anon, authenticated',
      'i',
    ));
  }
});

test('production Edge Function deployment retries transient failures with bounded backoff', async () => {
  assert.equal(EDGE_FUNCTION_DEPLOY_MAX_ATTEMPTS, 3);
  let attempts = 0;
  const delays = [];
  const result = await retryTransientOperation(async () => {
    attempts += 1;
    if (attempts < 3) throw new Error('simulated transient provider error');
    return 'deployed';
  }, { delay: async (ms) => delays.push(ms) });

  assert.equal(result, 'deployed');
  assert.equal(attempts, 3);
  assert.deepEqual(delays, [2000, 4000]);
});

test('production Edge Function deployment stops after the configured retry limit', async () => {
  let attempts = 0;
  await assert.rejects(() => retryTransientOperation(async () => {
    attempts += 1;
    throw new Error('simulated persistent deploy error');
  }, { delay: async () => {} }), /simulated persistent deploy error/);
  assert.equal(attempts, EDGE_FUNCTION_DEPLOY_MAX_ATTEMPTS);
});

test('Money Movement migration 220 indexes each previously unindexed foreign key', async () => {
  const sql = await read('supabase/migrations/220_Money_Movement_Foreign_Key_Index_Hardening.sql');
  const indexes = [
    ['money_movement_destinations_provider_idx', 'money_movement_destinations', 'provider_id'],
    ['money_movement_events_transfer_idx', 'money_movement_events', 'transfer_id'],
    ['money_movement_ledger_entries_journal_idx', 'money_movement_ledger_entries', 'journal_id'],
    ['money_movement_payout_auth_authorized_by_idx', 'money_movement_payout_authorizations', 'authorized_by'],
    ['money_movement_transfers_destination_idx', 'money_movement_transfers', 'destination_id'],
    ['money_movement_transfers_payout_authorization_idx', 'money_movement_transfers', 'payout_authorization_id'],
  ];
  for (const [index, table, column] of indexes) {
    assert.match(sql, new RegExp(
      'create index if not exists ' + index + '\\\\s+on public\\\\.' + table + '\\\\s*\\\\(' + column + '\\\\)',
      'i',
    ));
  }
});
