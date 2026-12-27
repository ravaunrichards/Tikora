import { createClient } from 'npm:@supabase/supabase-js@2.120.1';
import md5 from 'npm:blueimp-md5@2.19.0';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

Deno.serve(async (request: Request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (request.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  const authorization = request.headers.get('Authorization');
  const url = Deno.env.get('SUPABASE_URL');
  const anon = Deno.env.get('SUPABASE_ANON_KEY');
  const service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!authorization || !url || !anon || !service) return json({ error: 'Payment verification is not configured.' }, 503);

  const userClient = createClient(url, anon, { global: { headers: { Authorization: authorization } }, auth: { persistSession: false, autoRefreshToken: false } });
  const admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: auth, error: authError } = await userClient.auth.getUser();
  if (authError || !auth.user) return json({ error: 'Sign in to verify your card payment.' }, 401);
  const body = await request.json().catch(() => ({}));
  const orderId = String(body.order_id ?? '');
  const transactionId = String(body.transaction_id ?? '');
  const total = String(body.total ?? '');
  const status = String(body.status ?? '').toLowerCase();
  const hash = String(body.hash ?? '').toLowerCase();
  if (!/^[0-9a-f-]{36}$/i.test(orderId) || !transactionId || transactionId.length > 160) return json({ error: 'Invalid WiPay payment response.' }, 400);

  const { data: order, error: orderError } = await admin.from('wallet_topup_orders').select('*')
    .eq('id', orderId).eq('user_id', auth.user.id).eq('provider', 'wipay').maybeSingle();
  if (orderError || !order) return json({ error: 'This card payment does not belong to your account.' }, 404);
  const environment = order.payment_environment === 'sandbox' ? 'sandbox' : 'live';
  if (order.provider_order_id !== transactionId || String(body.order_id ?? '') !== order.id) return json({ error: 'Payment response does not match this Tikora order.' }, 409);
  if (status !== 'success') {
    if (order.status === 'created') await admin.from('wallet_topup_orders').update({ status: 'failed', updated_at: new Date().toISOString() }).eq('id', order.id);
    return json({ error: 'WiPay reports that this card payment was not successful.' }, 402);
  }
  const apiKey = environment === 'sandbox' ? '123' : Deno.env.get('WIPAY_LIVE_API_KEY') ?? Deno.env.get('WIPAY_API_KEY') ?? '';
  if (!apiKey) return json({ error: 'WiPay payment verification is not configured.' }, 503);
  const customerTotal = Number(total);
  if (!Number.isFinite(customerTotal) || customerTotal <= 0 || String(body.currency ?? '').toUpperCase() !== order.currency_code) {
    return json({ error: 'The payment response amount or currency is invalid.' }, 409);
  }
  // WiPay signs the ORIGINAL amount sent in the request (two decimals), not
  // the customer-facing total returned after checkout fees.
  const originalTotal = Number(order.amount).toFixed(2);
  const expectedHash = String(md5(transactionId + originalTotal + apiKey)).toLowerCase();
  const enc = new TextEncoder();
  const a = enc.encode(expectedHash), b = enc.encode(hash);
  let diff = a.length ^ b.length;
  for (let i = 0; i < Math.min(a.length, b.length); i++) diff |= a[i] ^ b[i];
  if (diff !== 0) return json({ error: 'WiPay payment verification failed. No wallet credit was issued.' }, 409);

  const { data: credited, error: creditError } = await admin.rpc('credit_tikora_wallet_topup', {
    p_order_id: order.id, p_capture_id: transactionId,
  });
  if (creditError || !credited?.length) return json({ error: 'Payment was verified but wallet credit needs reconciliation. Contact support; do not pay again.' }, 503);
  const balanceTable = environment === 'sandbox' ? 'wallet_sandbox_balances' : 'wallets';
  const { data: wallet, error: walletError } = await admin.from(balanceTable).select('coins').eq('user_id', auth.user.id).maybeSingle();
  if (walletError || !wallet) return json({ error: 'Payment is recorded; wallet balance refresh is pending.' }, 503);
  return json({ success: true, coins: Number(wallet.coins), paymentEnvironment: environment, alreadyCredited: Boolean(credited[0].already_credited) });
});
