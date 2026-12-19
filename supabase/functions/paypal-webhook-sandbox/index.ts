import { createClient } from 'npm:@supabase/supabase-js@2.120.0';
import {
  getPayPalAccessToken,
  getPayPalConfig,
  validCurrencyAmount,
  verifyPayPalWebhook,
} from '../_shared/paypal.ts';

function jsonResponse(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

Deno.serve(async (request: Request) => {
  if (request.method !== 'POST') return jsonResponse({ error: 'Method not allowed' }, 405);

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!supabaseUrl || !serviceRoleKey) return jsonResponse({ error: 'Webhook service is not configured' }, 503);

  let rawEventBody = '';
  let event: Record<string, unknown>;
  try {
    rawEventBody = await request.text();
    event = JSON.parse(rawEventBody);
  } catch { return jsonResponse({ error: 'Invalid webhook payload' }, 400); }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  try {
    const config = getPayPalConfig('sandbox', true);
    const accessToken = await getPayPalAccessToken(config);
    const verified = await verifyPayPalWebhook(config, accessToken, request, event, rawEventBody);
    if (!verified) return jsonResponse({ error: 'Webhook signature verification failed' }, 401);

    if (event.event_type !== 'PAYMENT.CAPTURE.COMPLETED') {
      return jsonResponse({ received: true, ignored: true });
    }

    const resource = (event.resource ?? {}) as Record<string, any>;
    const captureId = String(resource.id ?? '');
    const providerOrderId = String(resource.supplementary_data?.related_ids?.order_id ?? '');
    const customOrderId = String(resource.custom_id ?? '');
    if (!captureId || (!providerOrderId && !customOrderId)) {
      return jsonResponse({ error: 'Verified payment event is missing its order reference' }, 400);
    }

    let query = admin.from('wallet_topup_orders').select('*');
    query = providerOrderId
      ? query.eq('provider_order_id', providerOrderId)
      : query.eq('id', customOrderId);
    const { data: order, error: orderError } = await query.maybeSingle();
    if (orderError) return jsonResponse({ error: 'Top-up order lookup failed' }, 500);
    if (!order || (order.payment_environment ?? 'live') !== 'sandbox' || (customOrderId && customOrderId !== order.id) ||
        (providerOrderId && providerOrderId !== order.provider_order_id)) {
      return jsonResponse({ error: 'Payment event does not match a Tikora order' }, 404);
    }
    if (!validCurrencyAmount(resource.amount?.value, resource.amount?.currency_code, Number(order.amount), order.currency_code)) {
      return jsonResponse({ error: 'Payment amount does not match the Tikora order' }, 409);
    }

    const { error: creditError } = await admin.rpc('credit_tikora_wallet_topup', {
      p_order_id: order.id,
      p_capture_id: captureId,
    });
    if (creditError) return jsonResponse({ error: 'Verified payment is awaiting wallet reconciliation' }, 503);
    return jsonResponse({ received: true, credited: true });
  } catch {
    return jsonResponse({ error: 'Webhook verification service is not available' }, 503);
  }
});
