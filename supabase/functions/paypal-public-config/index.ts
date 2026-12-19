import { createClient } from 'npm:@supabase/supabase-js@2.120.0';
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

Deno.serve(async (request: Request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (request.method !== 'POST') return jsonResponse({ error: 'Method not allowed' }, 405);
  const authorization = request.headers.get('Authorization');
  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  if (!authorization || !supabaseUrl || !anonKey) {
    return jsonResponse({ error: 'PayPal card checkout is not configured' }, 503);
  }
  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await userClient.auth.getUser();
  if (error || !data.user) return jsonResponse({ error: 'Sign in to access card checkout' }, 401);

  let environment: PayPalEnvironment = 'live';
  try {
    const body = await request.json().catch(() => ({}));
    environment = body?.paymentEnvironment ?? 'live';
    if (environment !== 'live' && environment !== 'sandbox') return jsonResponse({ error: 'Invalid payment environment' }, 400);
    if (environment === 'sandbox') {
      const { data: isAdmin, error: adminError } = await userClient.rpc('is_tikora_admin');
      if (adminError || isAdmin !== true) return jsonResponse({ error: 'Sandbox checkout is restricted to Tikora administrators' }, 403);
    }
    const config = getPayPalConfig(environment);
    const accessToken = await getPayPalAccessToken(config);
    const tokenResponse = await fetch(config.apiBase + '/v1/identity/generate-token', {
      method: 'POST',
      headers: {
        Authorization: 'Bearer ' + accessToken,
        'Content-Type': 'application/json',
        'Accept-Language': 'en_US',
      },
      body: '{}',
    });
    const tokenData = await tokenResponse.json().catch(() => ({}));
    if (!tokenResponse.ok || typeof tokenData.client_token !== 'string') {
      return jsonResponse({
        available: false,
        error: 'PayPal has not enabled browser card checkout for this merchant account. Use the secure PayPal checkout option or enable Advanced Credit and Debit Card Payments in PayPal.',
      });
    }
    return jsonResponse({ available: true, clientId: config.clientId, clientToken: tokenData.client_token });
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    return jsonResponse({
      available: false,
      error: message.startsWith('PayPal is not fully configured:')
        ? message
        : message === 'PayPal authentication failed'
          ? 'PayPal could not authenticate. Verify the configured merchant credentials and environment.'
          : 'PayPal card checkout is currently unavailable. Use the secure PayPal checkout option.',
    });
  }
});
