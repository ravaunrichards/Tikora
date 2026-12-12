import { config } from "./config.js";

type PayPalEnvironment = "sandbox" | "live";
type PayPalOrder = { id: string; status: string; links?: Array<{ rel: string; href: string }> };

function baseUrl(environment: PayPalEnvironment): string {
  return environment === "live" ? "https://api-m.paypal.com" : "https://api-m.sandbox.paypal.com";
}

async function accessToken(): Promise<string> {
  const credentials = Buffer.from(`${config.paypal.clientId()}:${config.paypal.clientSecret()}`).toString("base64");
  const response = await fetch(`${baseUrl(config.paypal.environment())}/v1/oauth2/token`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${credentials}`,
      "Content-Type": "application/x-www-form-urlencoded"
    },
    body: "grant_type=client_credentials"
  });
  if (!response.ok) throw new Error(`PayPal OAuth failed: ${response.status}`);
  const body = await response.json() as { access_token?: string };
  if (!body.access_token) throw new Error("PayPal did not return an access token");
  return body.access_token;
}

async function paypalRequest<T>(path: string, init: RequestInit = {}, requestId?: string): Promise<T> {
  const token = await accessToken();
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${token}`);
  headers.set("Content-Type", "application/json");
  if (requestId) headers.set("PayPal-Request-Id", requestId);
  const response = await fetch(`${baseUrl(config.paypal.environment())}${path}`, { ...init, headers });
  if (!response.ok) throw new Error(`PayPal API failed: ${response.status} ${await response.text()}`);
  return response.json() as Promise<T>;
}

export async function createPayPalOrder(input: {
  currency: string;
  amount: string;
  requestId: string;
  returnUrl: string;
  cancelUrl: string;
}): Promise<PayPalOrder> {
  if (!/^[A-Z]{3}$/.test(input.currency)) throw new Error("Currency must be a 3-letter ISO code");
  if (!/^(0|[1-9][0-9]*)(\.[0-9]{1,2})?$/.test(input.amount) || Number(input.amount) <= 0) {
    throw new Error("Amount must be a positive decimal with at most 2 places");
  }
  const body = {
    intent: "CAPTURE",
    purchase_units: [{ amount: { currency_code: input.currency, value: input.amount } }],
    application_context: { return_url: input.returnUrl, cancel_url: input.cancelUrl }
  };
  return paypalRequest<PayPalOrder>("/v2/checkout/orders", {
    method: "POST", body: JSON.stringify(body)
  }, input.requestId);
}

export async function capturePayPalOrder(orderId: string, requestId: string): Promise<PayPalOrder> {
  if (!/^[A-Z0-9-]{5,64}$/i.test(orderId)) throw new Error("Invalid PayPal order ID");
  return paypalRequest<PayPalOrder>(`/v2/checkout/orders/${encodeURIComponent(orderId)}/capture`, {
    method: "POST", body: "{}"
  }, requestId);
}

// Verify every PayPal webhook before processing its event. Supply the original parsed
// transmission headers and exact raw event body from the HTTP request.
export async function verifyPayPalWebhook(input: {
  authAlgo: string;
  certUrl: string;
  transmissionId: string;
  transmissionSig: string;
  transmissionTime: string;
  webhookEvent: unknown;
}): Promise<boolean> {
  const webhookId = config.paypal.webhookId();
  const result = await paypalRequest<{ verification_status?: string }>(
    "/v1/notifications/verify-webhook-signature",
    {
      method: "POST",
      body: JSON.stringify({
        auth_algo: input.authAlgo,
        cert_url: input.certUrl,
        transmission_id: input.transmissionId,
        transmission_sig: input.transmissionSig,
        transmission_time: input.transmissionTime,
        webhook_id: webhookId,
        webhook_event: input.webhookEvent
      })
    }
  );
  return result.verification_status === "SUCCESS";
}
