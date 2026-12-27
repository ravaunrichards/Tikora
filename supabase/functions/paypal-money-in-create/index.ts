import { createClient } from 'npm:@supabase/supabase-js@2.120.1';
import { getPayPalAccessToken, getPayPalConfig, type PayPalEnvironment } from '../_shared/paypal.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
function jsonResponse(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
}

Deno.serve(async (request: Request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (request.method !== 'POST') return jsonResponse({ error: 'Method not allowed' }, 405);
  const authorization = request.headers.get('Authorization');
  const url = Deno.env.get('SUPABASE_URL');
  const anon = Deno.env.get('SUPABASE_ANON_KEY');
  const service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!authorization || !url || !anon || !service) return jsonResponse({ error: 'Cash-in service is not configured' }, 503);

  const userClient = createClient(url, anon, { global: { headers: { Authorization: authorization } }, auth: { persistSession: false, autoRefreshToken: false } });
  const { data: authData, error: authError } = await userClient.auth.getUser();
  if (authError || !authData.user) return jsonResponse({ error: 'Sign in to add cash' }, 401);

  let body: { amount?: number; currency?: string; requestId?: string; environment?: PayPalEnvironment };
  try { body = await request.json(); } catch { return jsonResponse({ error: 'Invalid request body' }, 400); }
  const amount = Number(body.amount);
  const currency = String(body.currency ?? '').toUpperCase();
  const requestId = body.requestId ?? '';
  const environment = body.environment ?? 'live';
  if (!Number.isFinite(amount) || amount < 1 || amount > 100000 || Math.round(amount * 100) / 100 !== amount ||
      !/^[A-Z]{3}$/.test(currency) || !/^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(requestId) ||
      (environment !== 'live' && environment !== 'sandbox')) {
    return jsonResponse({ error: 'Enter a valid amount, currency and unique request ID' }, 400);
  }
  if (environment === 'sandbox') {
    const { data: admin } = await userClient.rpc('is_tikora_admin');
    if (admin !== true) return jsonResponse({ error: 'Sandbox checkout is restricted to administrators' }, 403);
  }
  const flag = environment === 'sandbox' ? 'PAYPAL_SANDBOX_CASH_IN_ENABLED' : 'PAYPAL_LIVE_CASH_IN_ENABLED';
  if (Deno.env.get(flag) !== 'true') return jsonResponse({ error: 'PayPal cash-in is not enabled for this environment' }, 409);

  const { data: profile, error: profileError } = await userClient
    .from('money_movement_profiles')
    .select('compliance_status,risk_tier,transfer_restriction_reason,review_expires_at')
    .eq('user_id', authData.user.id).maybeSingle();
  if (profileError) return jsonResponse({ error: 'Eligibility could not be checked' }, 503);
  if (profile?.compliance_status !== 'verified' || !['standard','elevated'].includes(profile.risk_tier) ||
      profile.transfer_restriction_reason || (profile.review_expires_at && Date.parse(profile.review_expires_at) <= Date.now())) {
    return jsonResponse({ error: 'Complete identity verification before adding cash' }, 403);
  }

  const admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: capability, error: capError } = await admin.from('payment_provider_capabilities')
    .select('enabled,adapter_available,activation_status,last_test_status,verified_at')
    .eq('provider_id','paypal').eq('capability','payin').maybeSingle();
  const { data: provider, error: providerError } = await admin.from('payment_provider_activation')
    .select('credentials_configured,activation_status,last_test_status,verified_at')
    .eq('provider_id','paypal').maybeSingle();
  if (capError || providerError) return jsonResponse({ error: 'Provider readiness could not be checked' }, 503);
  if (!capability?.enabled || !capability.adapter_available || capability.activation_status !== 'verified' ||
      capability.last_test_status !== 'passed' || !capability.verified_at ||
      !provider?.credentials_configured || provider.activation_status !== 'verified' ||
      provider.last_test_status !== 'passed' || !provider.verified_at) {
    return jsonResponse({ error: 'PayPal cash-in has not passed provider verification' }, 409);
  }

  const { data: existing, error: existingError } = await admin.from('money_movement_funding_intents')
    .select('id,amount,currency_code,status,provider_order_ref,approval_url')
    .eq('user_id',authData.user.id).eq('idempotency_key',requestId).maybeSingle();
  if (existingError) return jsonResponse({ error: 'Funding request could not be checked' }, 503);
  if (existing) {
    if (Number(existing.amount) !== amount || existing.currency_code !== currency) return jsonResponse({ error: 'Request ID was already used for a different funding amount' }, 409);
    if (existing.approval_url && existing.status !== 'failed' && existing.status !== 'cancelled') {
      return jsonResponse({ fundingIntentId: existing.id, approvalUrl: existing.approval_url, status: existing.status, resumed: true });
    }
    return jsonResponse({ error: 'This funding request is already being processed. Check its status before creating another.' }, 409);
  }

  let config;
  try { config = getPayPalConfig(environment); } catch { return jsonResponse({ error: 'PayPal credentials are not configured' }, 503); }
  let appUrl: URL;
  try {
    appUrl = new URL(Deno.env.get('TIKORA_PUBLIC_APP_URL') ?? '');
    if (appUrl.protocol !== 'https:') throw new Error('HTTPS required');
  } catch { return jsonResponse({ error: 'TIKORA_PUBLIC_APP_URL must be a valid HTTPS app URL' }, 503); }

  const { data: intent, error: intentError } = await admin.from('money_movement_funding_intents').insert({
    user_id: authData.user.id, provider_id: 'paypal', amount, currency_code: currency,
    status: 'created', idempotency_key: requestId,
  }).select('id').single();
  if (intentError || !intent) return jsonResponse({ error: 'Funding request could not be created' }, 409);

  try {
    const token = await getPayPalAccessToken(config);
    const returnUrl = new URL(appUrl.toString());
    returnUrl.searchParams.set('moneyMovement','success');
    returnUrl.searchParams.set('tikoraFeature','money-movement');
    returnUrl.searchParams.set('fundingIntentId',intent.id);
    const cancelUrl = new URL(appUrl.toString());
    cancelUrl.searchParams.set('moneyMovement','cancel');
    cancelUrl.searchParams.set('tikoraFeature','money-movement');
    cancelUrl.searchParams.set('fundingIntentId',intent.id);
    const response = await fetch(config.apiBase + '/v2/checkout/orders', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json', 'PayPal-Request-Id': intent.id },
      body: JSON.stringify({
        intent: 'CAPTURE',
        purchase_units: [{
          reference_id: intent.id,
          custom_id: intent.id,
          description: 'TIKORA cash account funding',
          amount: { currency_code: currency, value: amount.toFixed(2) },
        }],
        application_context: {
          brand_name: 'TIKORA',
          user_action: 'PAY_NOW',
          return_url: returnUrl.toString(),
          cancel_url: cancelUrl.toString(),
        },
      }),
    });
    const result = await response.json().catch(() => ({}));
    const approvalUrl = Array.isArray(result?.links) ? result.links.find((link: any) => link.rel === 'approve' || link.rel === 'payer-action')?.href : null;
    if (!response.ok || typeof result?.id !== 'string' || typeof approvalUrl !== 'string') {
      await admin.from('money_movement_funding_intents').update({ status: 'failed', updated_at: new Date().toISOString() }).eq('id',intent.id);
      return jsonResponse({ error: 'PayPal did not create a cash-in approval. No cash was credited.' }, 502);
    }
    await admin.from('money_movement_funding_intents').update({
      status: 'approved', provider_order_ref: result.id, approval_url: approvalUrl, updated_at: new Date().toISOString(),
    }).eq('id',intent.id);
    return jsonResponse({ fundingIntentId: intent.id, approvalUrl, status: 'approved' }, 201);
  } catch {
    await admin.from('money_movement_funding_intents').update({ status: 'under_review', updated_at: new Date().toISOString() }).eq('id',intent.id);
    return jsonResponse({ fundingIntentId: intent.id, status: 'under_review', error: 'PayPal order status is uncertain. Do not create a second funding request.' }, 503);
  }
});
