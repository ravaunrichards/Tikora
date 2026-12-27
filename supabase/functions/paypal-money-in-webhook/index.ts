import { createClient } from 'npm:@supabase/supabase-js@2.120.1';
import { getPayPalAccessToken, getPayPalConfig, verifyPayPalWebhook, type PayPalEnvironment } from '../_shared/paypal.ts';

function jsonResponse(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}
async function sha256(value: string) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

Deno.serve(async (request: Request) => {
  if (request.method !== 'POST') return jsonResponse({ error: 'Method not allowed' }, 405);
  const url = Deno.env.get('SUPABASE_URL');
  const service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !service) return jsonResponse({ error: 'Webhook service is not configured' }, 503);
  let rawBody = '';
  let event: Record<string, any>;
  try { rawBody = await request.text(); event = JSON.parse(rawBody); }
  catch { return jsonResponse({ error: 'Invalid webhook payload' }, 400); }
  const eventId = typeof event.id === 'string' ? event.id : '';
  const eventType = typeof event.event_type === 'string' ? event.event_type : '';
  if (!eventId || !eventType) return jsonResponse({ error: 'Webhook event identity is missing' }, 400);
  if (eventType !== 'PAYMENT.CAPTURE.COMPLETED') return jsonResponse({ received: true, ignored: true });

  const admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });
  let environment: PayPalEnvironment | null = null;
  try {
    for (const candidate of ['live','sandbox'] as PayPalEnvironment[]) {
      const webhookId = Deno.env.get(candidate === 'sandbox' ? 'PAYPAL_SANDBOX_CASH_IN_WEBHOOK_ID' : 'PAYPAL_LIVE_CASH_IN_WEBHOOK_ID') ?? '';
      if (!webhookId) continue;
      try {
        const config = { ...getPayPalConfig(candidate), webhookId };
        const token = await getPayPalAccessToken(config);
        if (await verifyPayPalWebhook(config, token, request, event, rawBody)) { environment = candidate; break; }
      } catch { /* Try the other configured environment. */ }
    }
    if (!environment) return jsonResponse({ error: 'Webhook signature verification failed' }, 401);

    const resource = event.resource ?? {};
    const captureId = typeof resource.id === 'string' ? resource.id : '';
    const orderId = resource?.supplementary_data?.related_ids?.order_id ??
      resource?.invoice_id ?? resource?.custom_id ?? '';
    if (!captureId || typeof orderId !== 'string' || !orderId) return jsonResponse({ received: true, unmatched: true });

    const { data: intent, error: lookupError } = await admin.from('money_movement_funding_intents')
      .select('id,amount,currency_code,status,transfer_id')
      .eq('provider_id','paypal').eq('provider_order_ref',orderId).maybeSingle();
    if (lookupError) return jsonResponse({ error: 'Funding intent lookup failed' }, 503);
    if (!intent) return jsonResponse({ received: true, unmatched: true });
    if (Number(resource?.amount?.value) !== Number(intent.amount) ||
        resource?.amount?.currency_code !== intent.currency_code ||
        resource?.status !== 'COMPLETED') {
      return jsonResponse({ error: 'Capture details do not match the funding intent' }, 409);
    }

    const payloadHash = await sha256(rawBody);
    const { error: eventError } = await admin.from('money_movement_events').insert({
      transfer_id: intent.transfer_id,
      provider_id: 'paypal',
      environment,
      provider_event_id: eventId,
      event_type: eventType,
      payload_sha256: payloadHash,
      processing_status: 'received',
    });
    if (eventError) {
      const { data: duplicate } = await admin.from('money_movement_events').select('id,processing_status')
        .eq('provider_id','paypal').eq('environment',environment).eq('provider_event_id',eventId).maybeSingle();
      if (duplicate?.processing_status === 'processed') return jsonResponse({ received: true, duplicate: true });
      if (duplicate) {
        await admin.from('money_movement_events').update({ processing_status: 'processing', failure_code: null }).eq('id',duplicate.id);
      } else return jsonResponse({ error: 'Webhook event could not be recorded' }, 503);
    }

    const { data: transferId, error: postingError } = await admin.rpc('money_movement_post_confirmed_payin', {
      p_funding_intent_id: intent.id,
      p_provider_capture_ref: captureId,
    });
    if (postingError || typeof transferId !== 'string') {
      await admin.from('money_movement_events').update({ processing_status: 'failed', failure_code: 'CASH_IN_POSTING_FAILED' })
        .eq('provider_id','paypal').eq('environment',environment).eq('provider_event_id',eventId);
      return jsonResponse({ error: 'Verified capture is awaiting ledger reconciliation' }, 503);
    }
    await admin.from('money_movement_events').update({ transfer_id: transferId, processing_status: 'processed', processed_at: new Date().toISOString() })
      .eq('provider_id','paypal').eq('environment',environment).eq('provider_event_id',eventId);
    return jsonResponse({ received: true, processed: true });
  } catch {
    return jsonResponse({ error: 'Cash-in webhook verification is temporarily unavailable' }, 503);
  }
});
