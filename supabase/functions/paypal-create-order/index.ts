import { createClient } from 'npm:@supabase/supabase-js@2.120.1';
import { getPayPalAccessToken, getPayPalConfig, type PayPalEnvironment } from '../_shared/paypal.ts';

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
  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  try {
    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authorization } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: authData, error: authError } = await userClient.auth.getUser();
    if (authError || !authData.user) return jsonResponse({ error: 'Sign in to buy Tikora coins' }, 401);

    let body: { packageId?: string; customCoins?: number; requestId?: string; paymentEnvironment?: PayPalEnvironment };
    try { body = await request.json(); } catch { return jsonResponse({ error: 'Invalid request body' }, 400); }
    const paymentEnvironment = body.paymentEnvironment ?? 'live';
    if (paymentEnvironment !== 'live' && paymentEnvironment !== 'sandbox') return jsonResponse({ error: 'This payment option is unavailable.' }, 400);
    if (paymentEnvironment === 'sandbox') {
      const { data: isAdmin, error: adminError } = await userClient.rpc('is_tikora_admin');
      if (adminError || isAdmin !== true) return jsonResponse({ error: 'This payment option is unavailable.' }, 403);
    }

    // Admins may explicitly run a Live payment test from the protected
    // environment selector. PayPal OAuth and capture verification still apply.
    // Regular users are always Live, but only after merchant activation is verified.
    if (paymentEnvironment === 'live') {
      const { data: isAdmin, error: adminError } = await userClient.rpc('is_tikora_admin');
      if (adminError) {
        return jsonResponse({ error: 'Tikora administrator status could not be verified.' }, 503);
      }
      if (isAdmin !== true) {
        const { data: activation, error: activationError } = await admin
          .from('payment_provider_activation')
          .select('enabled, activation_status, credentials_configured, last_test_status, verified_at')
          .eq('provider_id', 'paypal')
          .maybeSingle();
        if (activationError) {
          return jsonResponse({ error: 'PayPal Live checkout is temporarily unavailable while merchant status is checked.' }, 503);
        }
        if (!activation || activation.enabled !== true ||
            activation.activation_status !== 'verified' ||
            activation.credentials_configured !== true ||
            activation.last_test_status !== 'passed' ||
            !activation.verified_at) {
          return jsonResponse({ error: 'PayPal Live checkout is not enabled and verified yet. Tikora must complete merchant credential verification and a successful payment test first.' }, 503);
        }
      }
    }
    const hasPackage = typeof body.packageId === 'string';
    const hasCustomCoins = body.customCoins !== undefined;
    if (!/^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(body.requestId ?? '') ||
        hasPackage === hasCustomCoins) {
      return jsonResponse({ error: 'Select one valid coin package or custom coin quantity' }, 400);
    }

    // Wallet top-ups use PayPal account approval redirect only. Card acquiring
    // is a separate merchant integration and must never bypass this approval flow.
    // Never trust arbitrary browser origins: the standalone origin is allowlisted.
    let appUrl = '';
    const requestOrigin = request.headers.get('origin') || '';
    if (requestOrigin === 'https://tikora-recharge.onrender.com') {
      appUrl = requestOrigin;
    } else {
      const { data: configuredAppUrl, error: appUrlError } = await admin.rpc('get_tikora_app_url');
      appUrl = typeof configuredAppUrl === 'string' ? configuredAppUrl.replace(/\/$/, '') : '';
      if (appUrlError || !appUrl) {
        return jsonResponse({ error: 'Secure checkout return URL is not configured' }, 503);
      }
    }
    const parsedAppUrl = new URL(appUrl);
    if (parsedAppUrl.protocol !== 'https:' && parsedAppUrl.hostname !== 'localhost') {
      return jsonResponse({ error: 'The checkout return URL must use HTTPS' }, 503);
    }

    let selectedPackage: { id: string | null; label: string; coins: number; amount: number; currency_code: string; active: boolean } | null = null;
    if (hasCustomCoins) {
      if (!Number.isSafeInteger(body.customCoins)) return jsonResponse({ error: 'Enter a whole number of coins' }, 400);
      const { data: settings, error: settingsError } = await admin
        .from('wallet_topup_settings')
        .select('currency_code, price_per_coin, min_custom_coins, max_custom_coins, custom_enabled')
        .eq('id', true).maybeSingle();
      if (settingsError) return jsonResponse({ error: 'Custom coin pricing could not be verified' }, 500);
      if (!settings || !settings.custom_enabled || !settings.price_per_coin) {
        return jsonResponse({ error: 'Custom coin purchases are not currently available' }, 409);
      }
      const coins = Number(body.customCoins);
      if (coins < Number(settings.min_custom_coins) || coins > Number(settings.max_custom_coins)) {
        return jsonResponse({ error: 'The requested coin quantity is outside Tikora’s allowed range' }, 400);
      }
      const amount = Math.round(coins * Number(settings.price_per_coin) * 100) / 100;
      if (!Number.isFinite(amount) || amount <= 0 || amount > 9999999999.99) return jsonResponse({ error: 'The custom purchase amount is invalid' }, 400);
      selectedPackage = {
        id: null, label: 'Custom ' + coins + ' coins', coins, amount,
        currency_code: String(settings.currency_code), active: true,
      };
    } else {
      if (!/^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(body.packageId ?? '')) {
        return jsonResponse({ error: 'Select a valid coin package and retry checkout' }, 400);
      }
      const { data: packageRow, error: packageError } = await admin
        .from('wallet_topup_packages')
        .select('id, label, coins, amount, currency_code, active')
        .eq('id', body.packageId)
        .eq('active', true)
        .maybeSingle();
      if (packageError) return jsonResponse({ error: 'Coin package could not be verified' }, 500);
      if (!packageRow) return jsonResponse({ error: 'This coin package is no longer available' }, 404);
      selectedPackage = {
        id: packageRow.id, label: packageRow.label, coins: Number(packageRow.coins),
        amount: Number(packageRow.amount), currency_code: packageRow.currency_code, active: true,
      };
    }

    let order: Record<string, unknown> | null = null;
    const { data: existing, error: existingError } = await admin
      .from('wallet_topup_orders')
      .select('*')
      .eq('user_id', authData.user.id)
      .eq('idempotency_key', body.requestId)
      .maybeSingle();
    if (existingError) return jsonResponse({ error: 'Checkout order could not be read' }, 500);
    if (existing) {
      if ((existing.payment_environment ?? 'live') !== paymentEnvironment) return jsonResponse({ error: 'This checkout request belongs to a different payment environment' }, 409);
      if (existing.provider_order_id && existing.status === 'created' && existing.approval_url) {
        return jsonResponse({
          providerOrderId: existing.provider_order_id,
          ...(existing.approval_url ? { approvalUrl: existing.approval_url } : {}),
        });
      }
      if (existing.status !== 'created') return jsonResponse({ error: 'This checkout request has already been used' }, 409);
      order = existing;
    }

    // Validate PayPal configuration and authenticate before creating a local order.
    // This prevents failed configuration checks from leaving orphaned pending orders.
    const config = getPayPalConfig(paymentEnvironment);
    const accessToken = await getPayPalAccessToken(config);

    if (!order) {
      const { data: inserted, error: insertError } = await admin
        .from('wallet_topup_orders')
        .insert({
          user_id: authData.user.id,
          package_id: selectedPackage.id,
          idempotency_key: body.requestId,
          coins: selectedPackage.coins,
          amount: selectedPackage.amount,
          currency_code: selectedPackage.currency_code,
          status: 'created',
          payment_environment: paymentEnvironment,
        })
        .select('*')
        .single();
      if (insertError || !inserted) return jsonResponse({ error: 'Checkout order could not be created' }, 409);
      order = inserted;
    }

    if (!order) return jsonResponse({ error: 'Checkout order could not be prepared' }, 500);
    const amount = Number(order.amount).toFixed(2);
    const providerResponse = await fetch(config.apiBase + '/v2/checkout/orders', {
      method: 'POST',
      headers: {
        Authorization: 'Bearer ' + accessToken,
        'Content-Type': 'application/json',
        'PayPal-Request-Id': String(order.id),
      },
      body: JSON.stringify({
        intent: 'CAPTURE',
        purchase_units: [{
          reference_id: String(order.id),
          custom_id: String(order.id),
          description: String(selectedPackage.label).slice(0, 127),
          amount: {
            currency_code: String(order.currency_code),
            value: amount,
          },
        }],
        payment_source: {
          paypal: {
            experience_context: {
              brand_name: 'Tikora',
              landing_page: 'LOGIN',
              user_action: 'PAY_NOW',
              shipping_preference: 'NO_SHIPPING',
              return_url: appUrl + '/?paypal=success',
              cancel_url: appUrl + '/?paypal=cancel',
            },
          },
        },
      }),
    });
    const providerOrder = await providerResponse.json().catch(() => ({}));
    if (!providerResponse.ok || typeof providerOrder.id !== 'string') {
      await admin.from('wallet_topup_orders').update({ status: 'failed', updated_at: new Date().toISOString() }).eq('id', order.id);
      return jsonResponse({ error: 'PayPal could not start the secure checkout. Please retry.' }, 502);
    }

    const approval = Array.isArray(providerOrder.links)
      ? providerOrder.links.find((link: { rel?: string }) => link.rel === 'payer-action' || link.rel === 'approve')
      : null;
    if (!approval?.href || typeof approval.href !== 'string' || !approval.href.startsWith('https://')) {
      await admin.from('wallet_topup_orders').update({ status: 'failed', updated_at: new Date().toISOString() }).eq('id', order.id);
      return jsonResponse({ error: 'PayPal did not return a secure approval link' }, 502);
    }

    const { error: updateError } = await admin
      .from('wallet_topup_orders')
      .update({
        provider_order_id: providerOrder.id,
        approval_url: typeof approval?.href === 'string' ? approval.href : null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', order.id);
    if (updateError) return jsonResponse({ error: 'Checkout could not be finalized. Contact support before retrying.' }, 500);

    return jsonResponse({ providerOrderId: providerOrder.id, approvalUrl: approval.href });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Checkout setup failed';
    if (message.includes('is not fully configured:')) {
      console.error('PayPal provider configuration is incomplete:', message);
      return jsonResponse({ error: 'Secure checkout is temporarily unavailable. Please contact Tikora support.' }, 503);
    }
    if (message === 'PayPal authentication failed') {
      console.error('PayPal provider authentication failed.');
      return jsonResponse({ error: 'Secure checkout is temporarily unavailable. Please contact Tikora support.' }, 502);
    }
    console.error('PayPal create-order failed:', message);
    return jsonResponse({ error: 'Secure checkout could not be started. Please contact Tikora support.' }, 500);
  }
});
