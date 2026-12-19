export type PayPalConfig = {
  clientId: string;
  clientSecret: string;
  apiBase: string;
  webhookId: string;
};

export function getPayPalConfig(requireWebhook = false): PayPalConfig {
  const clientId = Deno.env.get('PAYPAL_CLIENT_ID') ?? '';
  const clientSecret = Deno.env.get('PAYPAL_CLIENT_SECRET') ?? '';
  const apiBase = (Deno.env.get('PAYPAL_API_BASE') ?? '').replace(/\/$/, '');
  const webhookId = Deno.env.get('PAYPAL_WEBHOOK_ID') ?? '';

  const missing: string[] = [];
  if (!clientId) missing.push('PAYPAL_CLIENT_ID');
  if (!clientSecret) missing.push('PAYPAL_CLIENT_SECRET');
  if (apiBase !== 'https://api-m.paypal.com' &&
      apiBase !== 'https://api-m.sandbox.paypal.com') {
    missing.push('PAYPAL_API_BASE (must be exactly https://api-m.paypal.com or https://api-m.sandbox.paypal.com)');
  }
  if (requireWebhook && !webhookId) missing.push('PAYPAL_WEBHOOK_ID');

  if (missing.length > 0) {
    throw new Error('PayPal is not fully configured: set ' + missing.join(', ') + ' in Supabase Edge Function secrets.');
  }
  return { clientId, clientSecret, apiBase, webhookId };
}

export async function getPayPalAccessToken(config: PayPalConfig): Promise<string> {
  const response = await fetch(config.apiBase + '/v1/oauth2/token', {
    method: 'POST',
    headers: {
      Authorization: 'Basic ' + btoa(config.clientId + ':' + config.clientSecret),
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: 'grant_type=client_credentials',
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || typeof payload.access_token !== 'string') {
    throw new Error('PayPal authentication failed');
  }
  return payload.access_token;
}

export async function verifyPayPalWebhook(
  config: PayPalConfig,
  accessToken: string,
  request: Request,
  event: Record<string, unknown>,
  rawEventBody: string,
): Promise<boolean> {
  const header = (name: string) => request.headers.get(name) ?? '';
  const transmissionId = header('paypal-transmission-id');
  const transmissionTime = header('paypal-transmission-time');
  const transmissionSignature = header('paypal-transmission-sig');
  const certUrl = header('paypal-cert-url');
  const authAlgo = header('paypal-auth-algo');

  if (!transmissionId || !transmissionTime || !transmissionSignature ||
      !certUrl || !authAlgo || !config.webhookId) return false;

  const response = await fetch(config.apiBase + '/v1/notifications/verify-webhook-signature', {
    method: 'POST',
    headers: {
      Authorization: 'Bearer ' + accessToken,
      'Content-Type': 'application/json',
    },
    // Keep the original webhook JSON bytes nested in the verification payload.
    // PayPal warns that parsing and re-serializing the event can invalidate verification.
    body: `{"auth_algo":${JSON.stringify(authAlgo)},"cert_url":${JSON.stringify(certUrl)},"transmission_id":${JSON.stringify(transmissionId)},"transmission_sig":${JSON.stringify(transmissionSignature)},"transmission_time":${JSON.stringify(transmissionTime)},"webhook_id":${JSON.stringify(config.webhookId)},"webhook_event":${rawEventBody}}`,
  });
  const result = await response.json().catch(() => ({}));
  return response.ok && result.verification_status === 'SUCCESS';
}

export function validCurrencyAmount(amount: unknown, currency: unknown, expectedAmount: number, expectedCurrency: string) {
  const numericAmount = typeof amount === 'string' || typeof amount === 'number' ? Number(amount) : NaN;
  return Number.isFinite(numericAmount) &&
    Math.abs(numericAmount - expectedAmount) < 0.000001 &&
    currency === expectedCurrency;
}
