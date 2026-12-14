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

  if (!clientId || !clientSecret ||
      (apiBase !== 'https://api-m.paypal.com' &&
       apiBase !== 'https://api-m.sandbox.paypal.com') ||
      (requireWebhook && !webhookId)) {
    throw new Error('PayPal is not fully configured');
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
    body: JSON.stringify({
      auth_algo: authAlgo,
      cert_url: certUrl,
      transmission_id: transmissionId,
      transmission_sig: transmissionSignature,
      transmission_time: transmissionTime,
      webhook_id: config.webhookId,
      webhook_event: event,
    }),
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
