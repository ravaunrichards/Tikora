import { isPlaceholderCredential } from './provider-config.ts';

export type PayPalEnvironment = 'live' | 'sandbox';

export type PayPalConfig = {
  environment: PayPalEnvironment;
  clientId: string;
  clientSecret: string;
  apiBase: string;
  webhookId: string;
};

export function getPayPalConfig(
  environment: PayPalEnvironment = 'live',
  requireWebhook = false,
): PayPalConfig {
  const prefix = environment === 'sandbox' ? 'PAYPAL_SANDBOX' : 'PAYPAL_LIVE';
  const legacy = environment === 'live';
  const read = (suffix: string, legacyName?: string) =>
    Deno.env.get(prefix + '_' + suffix) ?? (legacy && legacyName ? Deno.env.get(legacyName) : undefined) ?? '';
  const clientId = read('CLIENT_ID', 'PAYPAL_CLIENT_ID');
  const clientSecret = read('CLIENT_SECRET', 'PAYPAL_CLIENT_SECRET');
  const apiBase = read('API_BASE', 'PAYPAL_API_BASE').replace(/\/$/, '');
  const webhookId = read('WEBHOOK_ID', 'PAYPAL_WEBHOOK_ID');

  const expectedApiBase = environment === 'sandbox'
    ? 'https://api-m.sandbox.paypal.com'
    : 'https://api-m.paypal.com';
  const missing: string[] = [];
  if (isPlaceholderCredential(clientId)) missing.push(prefix + '_CLIENT_ID');
  if (isPlaceholderCredential(clientSecret)) missing.push(prefix + '_CLIENT_SECRET');
  if (apiBase !== expectedApiBase) missing.push(prefix + '_API_BASE (must be exactly ' + expectedApiBase + ')');
  if (requireWebhook && isPlaceholderCredential(webhookId)) missing.push(prefix + '_WEBHOOK_ID');
  if (missing.length > 0) {
    throw new Error('PayPal ' + environment + ' is not fully configured: set ' + missing.join(', ') + ' in Supabase Edge Function secrets.');
  }
  return { environment, clientId, clientSecret, apiBase, webhookId };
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
