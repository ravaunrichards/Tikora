import { createClient } from 'npm:@supabase/supabase-js@2.120.1';
import { getPayPalAccessToken, getPayPalConfig, verifyPayPalWebhook, type PayPalEnvironment } from '../_shared/paypal.ts';

function jsonResponse(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

async function sha256(value: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

Deno.serve(async (request: Request) => {
  if (request.method !== 'POST') return jsonResponse({ error: 'Method not allowed' }, 405);

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!supabaseUrl || !serviceRoleKey) return jsonResponse({ error: 'Webhook service is not configured' }, 503);

  let rawBody = '';
  let event: Record<string, any>;
  try {
    rawBody = await request.text();
    event = JSON.parse(rawBody);
  } catch { return jsonResponse({ error: 'Invalid webhook payload' }, 400); }

  const eventId = typeof event.id === 'string' ? event.id : '';
  const eventType = typeof event.event_type === 'string' ? event.event_type : '';
  if (!eventId || !eventType) return jsonResponse({ error: 'Webhook event identity is missing' }, 400);

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  let environment: PayPalEnvironment | null = null;
  try {
    for (const candidate of ['live', 'sandbox'] as PayPalEnvironment[]) {
      const webhookId = Deno.env.get(candidate === 'sandbox'
        ? 'PAYPAL_SANDBOX_PAYOUTS_WEBHOOK_ID'
        : 'PAYPAL_LIVE_PAYOUTS_WEBHOOK_ID') ?? '';
      if (!webhookId) continue;
      try {
        const baseConfig = getPayPalConfig(candidate);
        const config = { ...baseConfig, webhookId };
        const accessToken = await getPayPalAccessToken(config);
        if (await verifyPayPalWebhook(config, accessToken, request, event, rawBody)) {
          environment = candidate;
          break;
        }
      } catch {
        // Try the other configured environment without exposing provider details.
      }
    }
    if (!environment) return jsonResponse({ error: 'Webhook signature verification failed' }, 401);

    const resource = event.resource ?? {};
    const batchId = String(
      resource.payout_batch_id ??
      resource.payout_batch?.payout_batch_id ??
      (eventType.startsWith('PAYMENT.PAYOUTSBATCH.') ? resource.id : '') ??
      '',
    );
    if (!batchId) return jsonResponse({ received: true, ignored: true });

    const { data: transfer, error: transferError } = await admin
      .from('money_movement_transfers')
      .select('id, destination_id')
      .eq('provider_id', 'paypal')
      .eq('provider_transfer_ref', batchId)
      .maybeSingle();
    if (transferError) return jsonResponse({ error: 'Payout transfer lookup failed' }, 503);
    if (!transfer) return jsonResponse({ received: true, unmatched: true });

    const payloadHash = await sha256(rawBody);
    const { error: eventInsertError } = await admin.from('money_movement_events').insert({
      transfer_id: transfer.id,
      provider_id: 'paypal',
      environment,
      provider_event_id: eventId,
      event_type: eventType,
      payload_sha256: payloadHash,
      processing_status: 'received',
    });
    if (eventInsertError) {
      // A duplicate provider event is an expected idempotent webhook retry.
      const { data: duplicate } = await admin.from('money_movement_events')
        .select('id, processing_status').eq('provider_id', 'paypal').eq('environment', environment)
        .eq('provider_event_id', eventId).maybeSingle();
      if (duplicate && duplicate.processing_status !== 'failed') {
        return jsonResponse({ received: true, duplicate: true });
      }
      if (duplicate) {
        await admin.from('money_movement_events').update({
          processing_status: 'processing',
          failure_code: null,
        }).eq('id', duplicate.id);
      } else {
        return jsonResponse({ error: 'Payout event could not be recorded' }, 503);
      }
    }

    let status: string | null = null;
    if (eventType === 'PAYMENT.PAYOUTSBATCH.SUCCESS' || eventType === 'PAYMENT.PAYOUTS-ITEM.SUCCEEDED') {
      status = 'completed';
    } else if (
      eventType === 'PAYMENT.PAYOUTSBATCH.DENIED' ||
      eventType === 'PAYMENT.PAYOUTS-ITEM.FAILED'
    ) {
      status = 'failed';
    } else if (
      eventType === 'PAYMENT.PAYOUTSBATCH.PROCESSING' ||
      eventType === 'PAYMENT.PAYOUTS-ITEM.BLOCKED' ||
      eventType === 'PAYMENT.PAYOUTS-ITEM.UNCLAIMED'
    ) {
      status = eventType.endsWith('.PROCESSING') ? 'processing' : 'under_review';
    }

    if (status === 'completed' || status === 'failed') {
      const { error: finalizeError } = await admin.rpc('money_movement_finalize_payout', {
        p_transfer_id: transfer.id,
        p_success: status === 'completed',
        p_provider_status: eventType,
      });
      if (finalizeError) {
        await admin.from('money_movement_events').update({
          processing_status: 'failed',
          failure_code: 'PAYOUT_LEDGER_FINALIZATION_FAILED',
        }).eq('provider_id', 'paypal').eq('environment', environment).eq('provider_event_id', eventId);
        return jsonResponse({ error: 'Verified payout event is awaiting ledger reconciliation' }, 503);
      }
      if (status === 'completed' && transfer.destination_id) {
        await admin.from('money_movement_destinations').update({
          status: 'verified',
          updated_at: new Date().toISOString(),
        }).eq('id', transfer.destination_id);
      }
    } else if (status) {
      const { error: updateError } = await admin.from('money_movement_transfers').update({
        status,
        provider_status: eventType,
        updated_at: new Date().toISOString(),
      }).eq('id', transfer.id);
      if (updateError) {
        await admin.from('money_movement_events').update({
          processing_status: 'failed',
          failure_code: 'TRANSFER_UPDATE_FAILED',
        }).eq('provider_id', 'paypal').eq('environment', environment).eq('provider_event_id', eventId);
        return jsonResponse({ error: 'Verified payout event is awaiting reconciliation' }, 503);
      }
    }

    await admin.from('money_movement_events').update({
      processing_status: status ? 'processed' : 'ignored',
      processed_at: new Date().toISOString(),
    }).eq('provider_id', 'paypal').eq('environment', environment).eq('provider_event_id', eventId);

    return jsonResponse({ received: true, processed: Boolean(status) });
  } catch {
    return jsonResponse({ error: 'Payout webhook verification is temporarily unavailable' }, 503);
  }
});
