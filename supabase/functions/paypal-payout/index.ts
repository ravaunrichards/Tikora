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

async function sha256(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(value.trim().toLowerCase());
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function validEmail(value: unknown): value is string {
  return typeof value === 'string' && value.length <= 254 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

Deno.serve(async (request: Request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (request.method !== 'POST') return jsonResponse({ error: 'Method not allowed' }, 405);

  const authorization = request.headers.get('Authorization');
  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!authorization || !supabaseUrl || !anonKey || !serviceRoleKey) {
    return jsonResponse({ error: 'Secure payout service is not configured' }, 503);
  }

  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: authData, error: authError } = await userClient.auth.getUser();
  if (authError || !authData.user) return jsonResponse({ error: 'Sign in to request a payout' }, 401);

  let body: {
    recipientEmail?: string;
    amount?: number;
    currency?: string;
    requestId?: string;
    paymentEnvironment?: PayPalEnvironment;
    authorizationId?: string;
  };
  try { body = await request.json(); } catch { return jsonResponse({ error: 'Invalid request body' }, 400); }

  const recipientEmail = body.recipientEmail?.trim() ?? '';
  const amount = Number(body.amount);
  const currency = String(body.currency ?? '').toUpperCase();
  const requestId = body.requestId ?? '';
  const authorizationId = body.authorizationId ?? '';
  const environment = body.paymentEnvironment ?? 'live';

  if (!validEmail(recipientEmail) || !Number.isFinite(amount) || amount <= 0 ||
      amount > 100000 || !/^[A-Z]{3}$/.test(currency) ||
      !/^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(requestId) ||
      !/^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(authorizationId) ||
      Math.round(amount * 100) / 100 !== amount ||
      (environment !== 'live' && environment !== 'sandbox')) {
    return jsonResponse({ error: 'Enter a valid recipient, amount, currency and unique request ID' }, 400);
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  if (environment === 'sandbox') {
    const { data: isAdmin, error: adminError } = await userClient.rpc('is_tikora_admin');
    if (adminError || isAdmin !== true) return jsonResponse({ error: 'Sandbox payouts are restricted to administrators' }, 403);
  }

  // Payouts must be explicitly enabled in the Edge Function environment, independently
  // of the existing PayPal checkout credentials and webhook configuration.
  const enableKey = environment === 'sandbox' ? 'PAYPAL_SANDBOX_PAYOUTS_ENABLED' : 'PAYPAL_LIVE_PAYOUTS_ENABLED';
  if (Deno.env.get(enableKey) !== 'true') {
    return jsonResponse({ error: 'PayPal payouts are not enabled for this environment' }, 409);
  }

  const { data: capability, error: capabilityError } = await admin
    .from('payment_provider_capabilities')
    .select('enabled, adapter_available, activation_status, last_test_status, verified_at')
    .eq('provider_id', 'paypal')
    .eq('capability', 'payout')
    .maybeSingle();
  const { data: provider, error: providerError } = await admin
    .from('payment_provider_activation')
    .select('credentials_configured, activation_status, last_test_status, verified_at')
    .eq('provider_id', 'paypal')
    .maybeSingle();

  if (capabilityError || providerError) return jsonResponse({ error: 'Payout readiness could not be checked' }, 503);
  if (!capability?.enabled || !capability.adapter_available ||
      capability.activation_status !== 'verified' || capability.last_test_status !== 'passed' || !capability.verified_at ||
      !provider?.credentials_configured || provider.activation_status !== 'verified' ||
      provider.last_test_status !== 'passed' || !provider.verified_at) {
    return jsonResponse({ error: 'PayPal payouts have not passed Tikora activation and verification checks' }, 409);
  }

  const { data: compliance, error: complianceError } = await admin
    .from('money_movement_profiles')
    .select('compliance_status, risk_tier, transfer_restriction_reason')
    .eq('user_id', authData.user.id)
    .maybeSingle();
  if (complianceError) return jsonResponse({ error: 'Payout eligibility could not be checked' }, 503);
  if (compliance?.compliance_status !== 'verified' || compliance.transfer_restriction_reason ||
      compliance.risk_tier === 'high' || compliance.risk_tier === 'unassessed') {
    return jsonResponse({ error: 'Complete identity verification and payout eligibility checks before requesting a payout' }, 403);
  }

  const recipientHash = await sha256(recipientEmail);
  const { data: existing, error: existingError } = await admin
    .from('money_movement_transfers')
    .select('id, amount, currency_code, status, provider_transfer_ref, destination_id')
    .eq('sender_user_id', authData.user.id)
    .eq('idempotency_key', requestId)
    .maybeSingle();
  if (existingError) return jsonResponse({ error: 'Payout request could not be checked' }, 503);
  if (existing) {
    const { data: destination } = await admin.from('money_movement_destinations')
      .select('provider_recipient_ref')
      .eq('id', existing.destination_id)
      .maybeSingle();
    if (Number(existing.amount) !== amount || existing.currency_code !== currency ||
        destination?.provider_recipient_ref !== recipientHash) {
      return jsonResponse({ error: 'This request ID was already used for a different payout' }, 409);
    }
    return jsonResponse({
      transferId: existing.id,
      status: existing.status,
      ...(existing.provider_transfer_ref ? { providerBatchId: existing.provider_transfer_ref } : {}),
      alreadySubmitted: true,
    });
  }

  const { data: payoutAuthorization, error: authorizationError } = await admin
    .from('money_movement_payout_authorizations')
    .select('id, user_id, recipient_hash, amount, currency_code, expires_at, consumed_transfer_id')
    .eq('id', authorizationId)
    .eq('user_id', authData.user.id)
    .maybeSingle();
  if (authorizationError) return jsonResponse({ error: 'Payout approval could not be checked' }, 503);
  if (!payoutAuthorization || payoutAuthorization.consumed_transfer_id ||
      payoutAuthorization.recipient_hash !== recipientHash ||
      Number(payoutAuthorization.amount) !== amount ||
      payoutAuthorization.currency_code !== currency ||
      new Date(payoutAuthorization.expires_at).getTime() <= Date.now()) {
    return jsonResponse({ error: 'This payout does not have a matching, unused owner approval' }, 403);
  }

  let config;
  try { config = getPayPalConfig(environment); }
  catch { return jsonResponse({ error: 'PayPal payout credentials are not configured' }, 503); }

  const { data: destination, error: destinationError } = await admin
    .from('money_movement_destinations')
    .insert({
      user_id: authData.user.id,
      provider_id: 'paypal',
      destination_type: 'provider_wallet',
      provider_recipient_ref: recipientHash,
      display_label: 'PayPal recipient',
      currency_code: currency,
      status: 'pending_verification',
    })
    .select('id')
    .single();

  if (destinationError || !destination) {
    const { data: priorDestination } = await admin.from('money_movement_destinations')
      .select('id')
      .eq('user_id', authData.user.id)
      .eq('provider_id', 'paypal')
      .eq('provider_recipient_ref', recipientHash)
      .maybeSingle();
    if (!priorDestination) return jsonResponse({ error: 'Payout recipient could not be prepared' }, 409);
  }

  const destinationId = destination?.id ?? (await admin.from('money_movement_destinations')
    .select('id').eq('user_id', authData.user.id).eq('provider_id', 'paypal')
    .eq('provider_recipient_ref', recipientHash).single()).data?.id;

  if (!destinationId) return jsonResponse({ error: 'Payout recipient could not be prepared' }, 409);

  const { data: transfer, error: transferError } = await admin
    .from('money_movement_transfers')
    .insert({
      sender_user_id: authData.user.id,
      destination_id: destinationId,
      transfer_type: 'provider_wallet_payout',
      direction: 'outbound',
      provider_id: 'paypal',
      capability: 'payout',
      amount,
      currency_code: currency,
      status: 'created',
      idempotency_key: requestId,
      payout_authorization_id: authorizationId,
    })
    .select('id')
    .single();
  if (transferError || !transfer) return jsonResponse({ error: 'Payout request could not be recorded' }, 409);

  const { data: consumedAuthorization, error: consumeError } = await admin
    .from('money_movement_payout_authorizations')
    .update({ consumed_transfer_id: transfer.id })
    .eq('id', authorizationId)
    .is('consumed_transfer_id', null)
    .gt('expires_at', new Date().toISOString())
    .select('id')
    .maybeSingle();
  if (consumeError || !consumedAuthorization) {
    await admin.from('money_movement_transfers').update({
      status: 'cancelled',
      failure_code: 'PAYOUT_APPROVAL_ALREADY_USED',
      failure_message_safe: 'Payout approval was already used or expired.',
      updated_at: new Date().toISOString(),
    }).eq('id', transfer.id);
    return jsonResponse({ error: 'Payout approval was already used or expired' }, 409);
  }

  try {
    const accessToken = await getPayPalAccessToken(config);
    const providerResponse = await fetch(config.apiBase + '/v1/payments/payouts', {
      method: 'POST',
      headers: {
        Authorization: 'Bearer ' + accessToken,
        'Content-Type': 'application/json',
        'PayPal-Request-Id': transfer.id,
      },
      body: JSON.stringify({
        sender_batch_header: {
          sender_batch_id: transfer.id,
          email_subject: 'You have a payment from Tikora',
          email_message: 'A Tikora payment is being sent to you.',
        },
        items: [{
          recipient_type: 'EMAIL',
          receiver: recipientEmail,
          sender_item_id: transfer.id.slice(0, 30),
          amount: { value: amount.toFixed(2), currency },
          note: 'Tikora payout',
        }],
      }),
    });
    const result = await providerResponse.json().catch(() => ({}));
    const batchId = result?.batch_header?.payout_batch_id;
    if (!providerResponse.ok || typeof batchId !== 'string') {
      await admin.from('money_movement_transfers').update({
        status: 'failed',
        failure_code: 'PROVIDER_REJECTED',
        failure_message_safe: 'PayPal did not accept the payout request.',
        updated_at: new Date().toISOString(),
      }).eq('id', transfer.id);
      return jsonResponse({ error: 'PayPal did not accept the payout request. No successful payout was confirmed.' }, 502);
    }

    await admin.from('money_movement_transfers').update({
      status: 'processing',
      provider_transfer_ref: batchId,
      provider_status: String(result?.batch_header?.batch_status ?? 'PENDING'),
      initiated_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }).eq('id', transfer.id);

    return jsonResponse({ transferId: transfer.id, providerBatchId: batchId, status: 'processing' }, 202);
  } catch {
    await admin.from('money_movement_transfers').update({
      status: 'under_review',
      failure_code: 'PROVIDER_STATUS_UNKNOWN',
      failure_message_safe: 'The provider response could not be confirmed. Check transfer status before retrying.',
      updated_at: new Date().toISOString(),
    }).eq('id', transfer.id);
    return jsonResponse({ transferId: transfer.id, status: 'under_review', error: 'Payout status is not yet confirmed. Do not submit it again.' }, 503);
  }
});
