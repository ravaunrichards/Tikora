import { createClient } from 'npm:@supabase/supabase-js@2.120.1'
import {
  getPayPalAccessToken,
  getPayPalConfig,
  validCurrencyAmount,
  verifyPayPalWebhook,
  type PayPalEnvironment,
} from './paypal.ts'

type OrderRow = {
  id: string
  user_id: string
  coins: number
  amount: number
  currency_code: string
  status: string
  payment_environment: string
  provider_order_id: string | null
  provider_capture_id: string | null
}
type JsonObject = Record<string, any>

function json(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  })
}

function captureIdFromResource(resource: JsonObject): string {
  const direct = resource.supplementary_data?.related_ids?.capture_id
  if (typeof direct === 'string' && direct) return direct
  const sellerTransaction = resource.seller_transaction_id ??
    resource.disputed_transactions?.[0]?.seller_transaction_id
  if (typeof sellerTransaction === 'string' && sellerTransaction) return sellerTransaction
  const links = Array.isArray(resource.links) ? resource.links : []
  const parent = links.find((link: JsonObject) => link.rel === 'up' && typeof link.href === 'string')
  if (parent) {
    const match = String(parent.href).match(/\/captures\/([^/?]+)/)
    if (match) return decodeURIComponent(match[1])
  }
  return ''
}

async function findOrder(admin: any, environment: PayPalEnvironment, resource: JsonObject): Promise<OrderRow | null> {
  const providerOrderId = String(resource.supplementary_data?.related_ids?.order_id ?? '')
  const customOrderId = String(resource.custom_id ?? '')
  const captureId = String(resource.id ?? '')
  let query = admin.from('wallet_topup_orders').select('*')
  if (providerOrderId) query = query.eq('provider_order_id', providerOrderId)
  else if (customOrderId) query = query.eq('id', customOrderId)
  else if (captureId) query = query.eq('provider_capture_id', captureId)
  else return null
  const { data, error } = await query.eq('payment_environment', environment).maybeSingle()
  if (error) throw new Error('topup_order_lookup_failed')
  return data as OrderRow | null
}

async function findOrderByCapture(admin: any, environment: PayPalEnvironment, captureId: string): Promise<OrderRow | null> {
  if (!captureId) return null
  const { data, error } = await admin.from('wallet_topup_orders').select('*')
    .eq('provider_capture_id', captureId).eq('payment_environment', environment).maybeSingle()
  if (error) throw new Error('capture_order_lookup_failed')
  return data as OrderRow | null
}

export async function handlePayPalWalletWebhook(request: Request, environment: PayPalEnvironment): Promise<Response> {
  if (request.method !== 'POST') return json({ error: 'Method not allowed' }, 405)
  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!supabaseUrl || !serviceRoleKey) return json({ error: 'Webhook service is not configured' }, 503)

  let rawEventBody: string
  let event: JsonObject
  try {
    rawEventBody = await request.text()
    if (rawEventBody.length > 256_000) return json({ error: 'Webhook payload is too large' }, 413)
    event = JSON.parse(rawEventBody)
  } catch {
    return json({ error: 'Invalid webhook payload' }, 400)
  }
  if (!event || typeof event !== 'object' || typeof event.id !== 'string' || typeof event.event_type !== 'string') {
    return json({ error: 'Webhook event identity is missing' }, 400)
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  let eventRowId: string | null = null

  try {
    const config = getPayPalConfig(environment, true)
    const accessToken = await getPayPalAccessToken(config)
    if (!await verifyPayPalWebhook(config, accessToken, request, event, rawEventBody)) {
      return json({ error: 'Webhook signature verification failed' }, 401)
    }

    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(rawEventBody))
    const payloadHash = Array.from(new Uint8Array(digest)).map((byte) => byte.toString(16).padStart(2, '0')).join('')
    const { data: received, error: insertError } = await admin.from('wallet_payment_events')
      .insert({
        provider: 'paypal',
        payment_environment: environment,
        provider_event_id: event.id,
        event_type: event.event_type,
        payload_sha256: payloadHash,
        processing_status: 'received',
      })
      .select('id')
      .single()
    if (insertError?.code === '23505') {
      const { data: existing, error: existingError } = await admin.from('wallet_payment_events')
        .select('id,processing_status,processing_started_at,payload_sha256')
        .eq('provider', 'paypal')
        .eq('payment_environment', environment)
        .eq('provider_event_id', event.id)
        .maybeSingle()
      if (existingError || !existing) return json({ error: 'Webhook event state could not be loaded' }, 503)
      if (existing.payload_sha256 !== payloadHash) {
        return json({ error: 'Webhook event ID was reused with a different payload' }, 409)
      }
      if (existing.processing_status === 'processed' || existing.processing_status === 'ignored') {
        return json({ received: true, duplicate: true })
      }
      const staleProcessing = existing.processing_status === 'processing' &&
        existing.processing_started_at &&
        new Date(existing.processing_started_at).getTime() < Date.now() - 5 * 60 * 1000
      if (existing.processing_status === 'processing' && !staleProcessing) {
        return json({ error: 'Webhook event is already being processed' }, 503)
      }
      const { data: claimed, error: claimError } = await admin.from('wallet_payment_events')
        .update({ processing_status: 'processing', processing_started_at: new Date().toISOString(), failure_code: null })
        .eq('id', existing.id)
        .in('processing_status', staleProcessing ? ['processing'] : ['received', 'failed'])
        .select('id')
        .maybeSingle()
      if (claimError || !claimed) return json({ error: 'Webhook event retry could not be claimed' }, 503)
      eventRowId = claimed.id
    } else {
      if (insertError || !received) return json({ error: 'Webhook event could not be recorded' }, 503)
      const { data: claimed, error: claimError } = await admin.from('wallet_payment_events')
        .update({ processing_status: 'processing', processing_started_at: new Date().toISOString() })
        .eq('id', received.id)
        .eq('processing_status', 'received')
        .select('id')
        .single()
      if (claimError || !claimed) return json({ error: 'Webhook event could not be claimed for processing' }, 503)
      eventRowId = claimed.id
    }

    const resource = (event.resource ?? {}) as JsonObject
    const eventType = event.event_type
    let order: OrderRow | null = null
    let ignored = false

    if (eventType === 'PAYMENT.CAPTURE.COMPLETED') {
      order = await findOrder(admin, environment, resource)
      const captureId = String(resource.id ?? '')
      if (!order || !captureId || resource.status !== 'COMPLETED' ||
          (resource.custom_id && resource.custom_id !== order.id) ||
          !validCurrencyAmount(resource.amount?.value, resource.amount?.currency_code, Number(order.amount), order.currency_code)) {
        throw new Error('verified_capture_does_not_match_tikora_order')
      }
      const { error } = await admin.rpc('credit_tikora_wallet_topup', {
        p_order_id: order.id,
        p_capture_id: captureId,
      })
      if (error) throw new Error('verified_capture_wallet_credit_failed')
    } else if (eventType === 'PAYMENT.CAPTURE.DENIED' || eventType === 'CHECKOUT.PAYMENT-APPROVAL.REVERSED') {
      order = await findOrder(admin, environment, resource)
      if (order && order.status === 'created') {
        const { error } = await admin.from('wallet_topup_orders')
          .update({ status: 'failed', updated_at: new Date().toISOString() })
          .eq('id', order.id).eq('status', 'created')
        if (error) throw new Error('failed_order_update_failed')
      }
    } else if (
      eventType === 'PAYMENT.CAPTURE.REFUNDED' ||
      eventType === 'PAYMENT.CAPTURE.REVERSED' ||
      eventType.startsWith('CUSTOMER.DISPUTE.')
    ) {
      const captureId = eventType === 'PAYMENT.CAPTURE.REVERSED'
        ? String(resource.id ?? '')
        : captureIdFromResource(resource)
      order = await findOrderByCapture(admin, environment, captureId)
      const disputeId = String(resource.dispute_id ?? resource.id ?? event.id)
      const isRefund = eventType === 'PAYMENT.CAPTURE.REFUNDED'
      const isChargeback = eventType === 'PAYMENT.CAPTURE.REVERSED' || eventType.includes('CHARGEBACK')
      const caseType = isRefund ? 'refund' : isChargeback ? 'chargeback' : 'dispute'
      const outcome = String(resource.dispute_outcome?.outcome_code ?? '').toUpperCase()
      const status = isRefund && resource.status === 'COMPLETED'
        ? 'refunded'
        : eventType === 'PAYMENT.CAPTURE.REVERSED'
          ? 'reversed'
          : eventType === 'CUSTOMER.DISPUTE.RESOLVED'
            ? outcome.includes('SELLER_FAVOUR') ? 'won' : outcome.includes('BUYER_FAVOUR') ? 'lost' : 'closed'
            : 'under_review'
      const amountValue = Number(resource.amount?.value ?? resource.disputed_transactions?.[0]?.gross_amount?.value)
      const currencyCode = String(resource.amount?.currency_code ?? resource.disputed_transactions?.[0]?.gross_amount?.currency_code ?? '')
      const coinsAffected = order && Number.isFinite(amountValue) && amountValue > 0 && amountValue <= Number(order.amount)
        ? Math.floor(Number(order.coins) * amountValue / Number(order.amount))
        : 0
      const { data: financialCase, error: caseError } = await admin.from('wallet_financial_cases')
        .upsert({
          provider: 'paypal',
          payment_environment: environment,
          provider_case_id: disputeId,
          user_id: order?.user_id ?? null,
          topup_order_id: order?.id ?? null,
          case_type: caseType,
          status,
          amount: Number.isFinite(amountValue) && amountValue >= 0 ? amountValue : null,
          currency_code: /^[A-Z]{3}$/.test(currencyCode) ? currencyCode : order?.currency_code ?? null,
          coins_affected: coinsAffected,
          reason: String(resource.reason ?? resource.reason_code ?? eventType).slice(0, 500),
          provider_updated_at: typeof resource.update_time === 'string' ? resource.update_time : null,
          metadata: { event_type: eventType, resource_id: resource.id ?? null, capture_id: captureId || null },
          updated_at: new Date().toISOString(),
        }, { onConflict: 'provider,payment_environment,provider_case_id' })
        .select('id')
        .single()
      if (caseError || !financialCase) throw new Error('financial_case_upsert_failed')
      const { error: auditError } = await admin.from('wallet_financial_audit').insert({
        actor_user_id: order?.user_id ?? null,
        order_id: order?.id ?? null,
        case_id: financialCase.id,
        action: 'paypal_' + eventType.toLowerCase().replace(/[^a-z0-9]+/g, '_'),
        details: { event_id: event.id, amount: amountValue, currency_code: currencyCode, coins_affected: coinsAffected, status },
      })
      if (auditError) throw new Error('financial_case_audit_failed')

      const confirmedReversal = (isRefund && resource.status === 'COMPLETED') ||
        isChargeback ||
        (eventType === 'CUSTOMER.DISPUTE.RESOLVED' && status === 'lost')
      if (confirmedReversal && order && coinsAffected > 0) {
        const { error: reversalError } = await admin.rpc('reverse_tikora_wallet_topup', {
          p_order_id: order.id,
          p_provider_event_id: event.id,
          p_case_id: financialCase.id,
          p_coins: coinsAffected,
          p_reason: caseType === 'refund' ? 'refund' : 'chargeback',
        })
        if (reversalError) throw new Error('confirmed_payment_reversal_failed')
      }
    } else {
      ignored = true
    }

    const { error: finishError } = await admin.from('wallet_payment_events').update({
      processing_status: ignored ? 'ignored' : 'processed',
      processed_at: new Date().toISOString(),
      order_id: order?.id ?? null,
      user_id: order?.user_id ?? null,
      failure_code: null,
    }).eq('id', eventRowId)
    if (finishError) throw new Error('webhook_event_finalize_failed')

    return json({ received: true, processed: !ignored, ignored, environment })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'webhook_processing_failed'
    console.error('PayPal webhook processing failed:', message)
    if (eventRowId) {
      await admin.from('wallet_payment_events').update({
        processing_status: 'failed',
        failure_code: message.slice(0, 120),
      }).eq('id', eventRowId)
    }
    return json({ error: 'Verified webhook could not be processed; provider retry is required' }, 503)
  }
}
