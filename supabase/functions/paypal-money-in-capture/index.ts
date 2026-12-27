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
  if (!authorization || !url || !anon || !service) return jsonResponse({ error: 'Cash-in capture service is not configured' }, 503);

  const userClient = createClient(url, anon, { global: { headers: { Authorization: authorization } }, auth: { persistSession: false, autoRefreshToken: false } });
  const { data: authData, error: authError } = await userClient.auth.getUser();
  if (authError || !authData.user) return jsonResponse({ error: 'Sign in to confirm the funding' }, 401);
  let body: { fundingIntentId?: string; environment?: PayPalEnvironment };
  try { body = await request.json(); } catch { return jsonResponse({ error: 'Invalid request body' }, 400); }
  const intentId = body.fundingIntentId ?? '';
  const environment = body.environment ?? 'live';
  if (!/^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(intentId) || (environment !== 'live' && environment !== 'sandbox')) {
    return jsonResponse({ error: 'Funding intent is invalid' }, 400);
  }
  if (environment === 'sandbox') {
    const { data: admin } = await userClient.rpc('is_tikora_admin');
    if (admin !== true) return jsonResponse({ error: 'Sandbox capture is restricted to administrators' }, 403);
  }
  const flag = environment === 'sandbox' ? 'PAYPAL_SANDBOX_CASH_IN_ENABLED' : 'PAYPAL_LIVE_CASH_IN_ENABLED';
  if (Deno.env.get(flag) !== 'true') return jsonResponse({ error: 'PayPal cash-in is not enabled' }, 409);

  const admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: intent, error: intentError } = await admin.from('money_movement_funding_intents')
    .select('id,user_id,provider_id,amount,currency_code,status,provider_order_ref,provider_capture_ref,transfer_id')
    .eq('id',intentId).eq('user_id',authData.user.id).maybeSingle();
  if (intentError) return jsonResponse({ error: 'Funding request could not be checked' }, 503);
  if (!intent) return jsonResponse({ error: 'Funding request was not found' }, 404);
  if (intent.status === 'completed' && intent.transfer_id) {
    return jsonResponse({ fundingIntentId: intent.id, transferId: intent.transfer_id, status: 'completed', alreadyPosted: true });
  }
  if (!intent.provider_order_ref || !['approved','capture_pending','under_review'].includes(intent.status)) {
    return jsonResponse({ error: 'Funding request is not ready for capture' }, 409);
  }

  let config;
  try { config = getPayPalConfig(environment); } catch { return jsonResponse({ error: 'PayPal credentials are not configured' }, 503); }
  const { error: markError } = await admin.from('money_movement_funding_intents')
    .update({ status: 'capture_pending', updated_at: new Date().toISOString() })
    .eq('id',intent.id).in('status',['approved','capture_pending','under_review']);
  if (markError) return jsonResponse({ error: 'Funding request could not be prepared for capture' }, 503);

  try {
    const token = await getPayPalAccessToken(config);
    let result: any = {};
    let response = await fetch(config.apiBase + '/v2/checkout/orders/' + encodeURIComponent(intent.provider_order_ref) + '/capture', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json', 'PayPal-Request-Id': intent.id },
      body: '{}',
    });
    result = await response.json().catch(() => ({}));
    if (!response.ok) {
      // A repeated capture can return a conflict after PayPal has already completed it.
      const lookup = await fetch(config.apiBase + '/v2/checkout/orders/' + encodeURIComponent(intent.provider_order_ref), {
        headers: { Authorization: 'Bearer ' + token },
      });
      if (lookup.ok) {
        const order = await lookup.json().catch(() => ({}));
        if (order?.status === 'COMPLETED') result = order;
        else return jsonResponse({ error: 'PayPal has not confirmed a completed capture. No cash was credited.' }, 409);
      } else {
        await admin.from('money_movement_funding_intents').update({ status: 'under_review', updated_at: new Date().toISOString() }).eq('id',intent.id);
        return jsonResponse({ fundingIntentId: intent.id, status: 'under_review', error: 'Capture status is uncertain. Do not submit a new funding request.' }, 503);
      }
    }

    const unit = result?.purchase_units?.[0];
    const capture = unit?.payments?.captures?.find((item: any) => item.status === 'COMPLETED');
    const capturedAmount = capture?.amount?.value;
    const capturedCurrency = capture?.amount?.currency_code;
    if (result?.status !== 'COMPLETED' || !capture?.id ||
        Number(capturedAmount) !== Number(intent.amount) || capturedCurrency !== intent.currency_code) {
      await admin.from('money_movement_funding_intents').update({ status: 'under_review', updated_at: new Date().toISOString() }).eq('id',intent.id);
      return jsonResponse({ fundingIntentId: intent.id, status: 'under_review', error: 'PayPal capture amount or status did not match the funding request. Funds were not credited.' }, 409);
    }

    const { data: transferId, error: postingError } = await admin.rpc('money_movement_post_confirmed_payin', {
      p_funding_intent_id: intent.id,
      p_provider_capture_ref: capture.id,
    });
    if (postingError || typeof transferId !== 'string') {
      await admin.from('money_movement_funding_intents').update({
        status: 'under_review', provider_capture_ref: capture.id, updated_at: new Date().toISOString(),
      }).eq('id',intent.id);
      return jsonResponse({ fundingIntentId: intent.id, status: 'under_review', error: 'PayPal confirmed the payment, but ledger posting needs reconciliation. Do not pay again.' }, 503);
    }
    return jsonResponse({ fundingIntentId: intent.id, transferId, status: 'completed' }, 200);
  } catch {
    await admin.from('money_movement_funding_intents').update({ status: 'under_review', updated_at: new Date().toISOString() }).eq('id',intent.id);
    return jsonResponse({ fundingIntentId: intent.id, status: 'under_review', error: 'Capture confirmation is pending. Do not submit another payment.' }, 503);
  }
});
