import { createClient } from 'npm:@supabase/supabase-js@2.120.1';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

function getConfig(environment: 'live' | 'sandbox') {
  const sandbox = environment === 'sandbox';
  const account = sandbox ? '1234567890' : Deno.env.get('WIPAY_LIVE_ACCOUNT_NUMBER') ?? Deno.env.get('WIPAY_MERCHANT_ID') ?? '';
  const apiKey = sandbox ? '123' : Deno.env.get('WIPAY_LIVE_API_KEY') ?? Deno.env.get('WIPAY_API_KEY') ?? '';
  if (!account || !apiKey) throw new Error('WiPay Live merchant credentials are not configured in Supabase Edge Function secrets.');
  return {
    account,
    endpoint: sandbox
      ? 'https://jmsb.wipayfinancial.com/plugins/payments/request'
      : 'https://jm.wipayfinancial.com/plugins/payments/request',
  };
}

Deno.serve(async (request: Request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (request.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  const authorization = request.headers.get('Authorization');
  const url = Deno.env.get('SUPABASE_URL');
  const anon = Deno.env.get('SUPABASE_ANON_KEY');
  const service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!authorization || !url || !anon || !service) return json({ error: 'Secure card checkout is not configured.' }, 503);

  const userClient = createClient(url, anon, { global: { headers: { Authorization: authorization } }, auth: { persistSession: false, autoRefreshToken: false } });
  const admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: auth, error: authError } = await userClient.auth.getUser();
  if (authError || !auth.user) return json({ error: 'Sign in to continue with card checkout.' }, 401);

  try {
    const body = await request.json().catch(() => ({}));
    const environment = body.paymentEnvironment === 'sandbox' ? 'sandbox' : 'live';
    if (body.paymentEnvironment && !['live', 'sandbox'].includes(body.paymentEnvironment)) return json({ error: 'Invalid payment environment.' }, 400);
    if (environment === 'sandbox') {
      const { data: isAdmin, error } = await userClient.rpc('is_tikora_admin');
      if (error || isAdmin !== true) return json({ error: 'Sandbox card checkout is restricted to Tikora administrators.' }, 403);
    } else {
      const { data: activation, error } = await admin.from('payment_provider_activation')
        .select('enabled,activation_status,credentials_configured,last_test_status,verified_at')
        .eq('provider_id', 'wipay').maybeSingle();
      if (error) return json({ error: 'WiPay Live status could not be verified.' }, 503);
      if (!activation || activation.enabled !== true || activation.activation_status !== 'verified' ||
          activation.credentials_configured !== true || activation.last_test_status !== 'passed' || !activation.verified_at) {
        return json({ error: 'Card checkout is not active yet. WiPay Live merchant verification and a successful test are required.' }, 503);
      }
    }
    const provider = getConfig(environment);
    const packageId = typeof body.packageId === 'string' ? body.packageId : '';
    const customCoins = body.customCoins;
    const requestId = typeof body.requestId === 'string' ? body.requestId : '';
    if (!/^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(requestId) || (!!packageId === (customCoins !== undefined))) {
      return json({ error: 'Select one valid package or custom coin quantity.' }, 400);
    }
    let selected: { id: string | null; label: string; coins: number; amount: number; currency: string };
    if (customCoins !== undefined) {
      if (!Number.isSafeInteger(customCoins)) return json({ error: 'Enter a whole number of coins.' }, 400);
      const { data: settings, error } = await admin.from('wallet_topup_settings')
        .select('currency_code,price_per_coin,min_custom_coins,max_custom_coins,custom_enabled').eq('id', true).maybeSingle();
      if (error || !settings?.custom_enabled || !settings.price_per_coin) return json({ error: 'Custom coin purchases are unavailable.' }, 409);
      if (customCoins < Number(settings.min_custom_coins) || customCoins > Number(settings.max_custom_coins)) return json({ error: 'Coin quantity is outside the allowed range.' }, 400);
      selected = { id: null, label: 'Custom ' + customCoins + ' coins', coins: customCoins,
        amount: Math.round(customCoins * Number(settings.price_per_coin) * 100) / 100, currency: String(settings.currency_code).toUpperCase() };
    } else {
      if (!/^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(packageId)) return json({ error: 'Select a valid coin package.' }, 400);
      const { data: p, error } = await admin.from('wallet_topup_packages')
        .select('id,label,coins,amount,currency_code').eq('id', packageId).eq('active', true).maybeSingle();
      if (error || !p) return json({ error: 'This coin package is unavailable.' }, 404);
      selected = { id: p.id, label: p.label, coins: Number(p.coins), amount: Number(p.amount), currency: String(p.currency_code).toUpperCase() };
    }
    if (!['JMD','USD'].includes(selected.currency)) return json({ error: 'WiPay Jamaica supports JMD or USD checkout for this merchant.' }, 400);
    const { data: appUrlData, error: appUrlError } = await admin.rpc('get_tikora_app_url');
    const appUrl = typeof appUrlData === 'string' ? appUrlData.replace(/\/$/, '') : '';
    if (appUrlError || !appUrl) return json({ error: 'Secure checkout return URL is not configured.' }, 503);

    const { data: existing, error: existingError } = await admin.from('wallet_topup_orders').select('*')
      .eq('user_id', auth.user.id).eq('idempotency_key', requestId).maybeSingle();
    if (existingError) return json({ error: 'Checkout order could not be read.' }, 500);
    if (existing) {
      if (existing.provider !== 'wipay' || existing.payment_environment !== environment) return json({ error: 'This checkout request was already used for a different payment method or environment.' }, 409);
      if (existing.status === 'created' && existing.approval_url) return json({ approvalUrl: existing.approval_url, orderId: existing.id });
      return json({ error: 'This checkout request has already been used.' }, 409);
    }

    const { data: order, error: insertError } = await admin.from('wallet_topup_orders').insert({
      user_id: auth.user.id, package_id: selected.id, idempotency_key: requestId, coins: selected.coins,
      amount: selected.amount, currency_code: selected.currency, status: 'created', provider: 'wipay',
      payment_environment: environment,
    }).select('*').single();
    if (insertError || !order) return json({ error: 'Card checkout order could not be created.' }, 409);

    const form = new URLSearchParams({
      account_number: provider.account, country_code: 'JM', currency: selected.currency, environment,
      fee_structure: 'merchant_absorb', method: 'credit_card', order_id: order.id,
      origin: 'TIKORA', response_url: appUrl + '/?wipay=return', total: Number(order.amount).toFixed(2),
      avs: '1', data: JSON.stringify({ tikora_order_id: order.id, payment_environment: environment }),
    });
    const response = await fetch(provider.endpoint, {
      method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' }, body: form.toString(),
    });
    const payload = await response.json().catch(() => ({}));
    let checkout: URL | null = null;
    try { checkout = new URL(typeof payload.url === 'string' ? payload.url : ''); } catch { /* invalid provider URL */ }
    if (!response.ok || !checkout || checkout.protocol !== 'https:' || !checkout.hostname.endsWith('wipayfinancial.com') || typeof payload.transaction_id !== 'string') {
      await admin.from('wallet_topup_orders').update({ status: 'failed', updated_at: new Date().toISOString() }).eq('id', order.id);
      console.error('WiPay hosted checkout bootstrap failed', { status: response.status });
      return json({ error: 'WiPay could not create a secure hosted card checkout. Please retry or contact support.' }, 502);
    }
    const { error: updateError } = await admin.from('wallet_topup_orders').update({
      provider_order_id: payload.transaction_id, approval_url: checkout.toString(), updated_at: new Date().toISOString(),
    }).eq('id', order.id);
    if (updateError) return json({ error: 'Checkout could not be finalized. Contact support before retrying.' }, 500);
    return json({ approvalUrl: checkout.toString(), orderId: order.id });
  } catch (error) {
    console.error('WiPay create-order error:', error instanceof Error ? error.message : 'unknown');
    return json({ error: 'Secure card checkout could not be started. Please contact Tikora support.' }, 500);
  }
});
