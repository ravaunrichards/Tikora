/** HMAC pseudonymization for payout recipient identifiers. Raw recipient email is never stored. */
export async function hashPayoutRecipient(email: string): Promise<string> {
  const secret = Deno.env.get('TIKORA_PAYOUT_RECIPIENT_HASH_SECRET') ?? '';
  if (secret.length < 32) throw new Error('Payout recipient hashing secret is not configured');
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const signature = await crypto.subtle.sign(
    'HMAC',
    key,
    new TextEncoder().encode(email.trim().toLowerCase()),
  );
  return [...new Uint8Array(signature)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
