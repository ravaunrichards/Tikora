import { createClient } from 'npm:@supabase/supabase-js@2.120.0';
import { getPayPalAccessToken, getPayPalConfig, validCurrencyAmount } from '../_shared/paypal.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function jsonResponse(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

Deno.serve(async (request: Request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (request.method !== 'POST') return jsonResponse({ error: 'Method not allowed' }, 405);

  const authorization = request.headers.get('Authorization');
  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!authorization || !supabaseUrl || !anonKey || !serviceRoleKey) {
    return jsonResponse({ error: 'Secure checkout is not configured' }, 503);
  }

  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: authData, error: authError } = await userClient.auth.getUser();
  if (authError || !authData.user) return jsonResponse({ error: 'Sign in to complete checkout' }, 401);

  let body: { providerOrderId?: string };
  try { body = await request.json(); } catch { return jsonResponse({ error: 'Invalid request body' }, 400); }
  const providerOrderId = body.providerOrderId?.trim() ?? '';
  if (!/^[A-Z0-9-]{8,80}$/i.test(providerOrderId)) return jsonResponse({ error: 'Invalid PayPal order ID' }, 400);

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: order, error: orderError } = await admin
    .from('wallet_topup_orders')
    .select('*')
    .eq('provider_order_id', providerOrderId)
    .eq('user_id', authData.user.id)
    .maybeSingle();
  if (orderError) return jsonResponse({ error: 'Your checkout order could not be verified' }, 500);
  if (!order) return jsonResponse({ error: 'This checkout does not belong to your account' }, 404);

  const environment = order.payment_environment === 'sandbox' ? 'sandbox' : 'live';
  if (order.status === 'completed') {
    const balanceTable = environment === 'sandbox' ? 'wallet_sandbox_balances' : 'wallets';
    const { data: wallet } = await admin.from(balanceTable).select('coins').eq('user_id', authData.user.id).maybeSingle();
    const balance = Number(wallet?.coins ?? 0);
    return jsonResponse({ success: true, coins: balance, ...(environment === 'sandbox' ? { sandboxBalance: balance } : {}), paymentEnvironment: environment, alreadyCredited: true });
  }
  if (order.status !== 'created') return jsonResponse({ error: 'This checkout is no longer payable' }, 409);

  try {
    const config = getPayPalConfig(environment);
    const accessToken = await getPayPalAccessToken(config);
    const response = await fetch(config.apiBase + '/v2/checkout/orders/' + encodeURIComponent(providerOrderId) + '/capture', {
      method: 'POST',
      headers: {
        Authorization: 'Bearer ' + accessToken,
        'Content-Type': 'application/json',
        'PayPal-Request-Id': String(order.id).slice(0, 36) + 'C',
      },
      body: '{}',
    });
    let captureOrder = await response.json().catch(() => ({}));

    if (!response.ok) {
      const alreadyCaptured = Array.isArray(captureOrder.details) &&
        captureOrder.details.some((item: { issue?: string }) => item.issue === 'ORDER_ALREADY_CAPTURED');
      if (!alreadyCaptured) return jsonResponse({ error: 'PayPal could not verify the payment capture' }, 409);
      const lookup = await fetch(config.apiBase + '/v2/checkout/orders/' + encodeURIComponent(providerOrderId), {
        headers: { Authorization: 'Bearer ' + accessToken },
      });
      if (!lookup.ok) return jsonResponse({ error: 'PayPal payment status could not be verified' }, 502);
      captureOrder = await lookup.json();
    }

    const purchaseUnit = Array.isArray(captureOrder.purchase_units)
      ? captureOrder.purchase_units.find((unit: { custom_id?: string; reference_id?: string }) =>
          unit.custom_id === order.id || unit.reference_id === order.id)
      : null;
    const captures = purchaseUnit?.payments?.captures ?? [];
    const capture = captures.find((item: { status?: string }) => item.status === 'COMPLETED');
    if (captureOrder.status !== 'COMPLETED' || !purchaseUnit || !capture?.id ||
        (purchaseUnit.custom_id && purchaseUnit.custom_id !== order.id) ||
        !validCurrencyAmount(capture.amount?.value, capture.amount?.currency_code, Number(order.amount), order.currency_code)) {
      return jsonResponse({ error: 'The payment details did not match this Tikora order' }, 409);
    }

    const { error: creditError } = await admin.rpc('credit_tikora_wallet_topup', {
      p_order_id: order.id,
      p_capture_id: capture.id,
    });
    if (creditError) return jsonResponse({ error: 'Payment was confirmed but the wallet credit needs reconciliation. Contact support; do not pay again.' }, 503);

    const balanceTable = environment === 'sandbox' ? 'wallet_sandbox_balances' : 'wallets';
    const { data: wallet, error: walletError } = await admin
      .from(balanceTable)
      .select('coins')
      .eq('user_id', authData.user.id)
      .single();
    if (walletError || !wallet) return jsonResponse({ error: 'Payment is recorded; wallet balance refresh is pending' }, 503);

    const balance = Number(wallet.coins);
    return jsonResponse({ success: true, coins: balance, ...(environment === 'sandbox' ? { sandboxBalance: balance } : {}), paymentEnvironment: environment, alreadyCredited: false });
  } catch {
    return jsonResponse({ error: 'Secure payment capture could not be completed' }, 500);
  }
});
