import { createClient } from 'npm:@supabase/supabase-js@2.120.1';
import { hashPayoutRecipient } from '../_shared/money-movement.ts';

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
  if (!authorization || !supabaseUrl || !anonKey) return jsonResponse({ error: 'Admin payout authorization is not configured' }, 503);

  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: authData, error: authError } = await userClient.auth.getUser();
  if (authError || !authData.user) return jsonResponse({ error: 'Sign in is required' }, 401);
  const { data: isOwner, error: ownerError } = await userClient.rpc('tikora_admin_portal_is_owner');
  if (ownerError || isOwner !== true) return jsonResponse({ error: 'Owner authorization required' }, 403);

  let body: {
    userId?: string;
    recipientEmail?: string;
    amount?: number;
    currency?: string;
    reason?: string;
    expiresAt?: string;
  };
  try { body = await request.json(); } catch { return jsonResponse({ error: 'Invalid request body' }, 400); }

  const userId = body.userId ?? '';
  const email = body.recipientEmail?.trim() ?? '';
  const amount = Number(body.amount);
  const currency = String(body.currency ?? '').toUpperCase();
  const reason = body.reason?.trim() ?? '';
  const expiresAt = body.expiresAt ?? '';
  const expiry = Date.parse(expiresAt);

  if (!/^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(userId) ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 ||
      !Number.isFinite(amount) || amount <= 0 || amount > 100000 ||
      Math.round(amount * 100) / 100 !== amount ||
      !/^[A-Z]{3}$/.test(currency) || reason.length < 5 || reason.length > 500 ||
      !Number.isFinite(expiry) || expiry <= Date.now() || expiry > Date.now() + 7 * 24 * 60 * 60 * 1000) {
    return jsonResponse({ error: 'Payout approval details are invalid' }, 400);
  }

  try {
    const recipientHash = await hashPayoutRecipient(email);
    const { data: authorizationId, error: rpcError } = await userClient.rpc('admin_portal_authorize_payout', {
      p_user_id: userId,
      p_recipient_hash: recipientHash,
      p_amount: amount,
      p_currency_code: currency,
      p_reason: reason,
      p_expires_at: new Date(expiry).toISOString(),
    });
    if (rpcError || typeof authorizationId !== 'string') {
      return jsonResponse({ error: 'Owner-approved payout authorization could not be created' }, 409);
    }
    return jsonResponse({ authorizationId, expiresAt: new Date(expiry).toISOString(), status: 'approved_for_single_use' }, 201);
  } catch {
    return jsonResponse({ error: 'Secure payout authorization is not configured' }, 503);
  }
});
