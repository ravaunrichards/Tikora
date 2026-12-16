-- Store a generated cleanup bearer token in Vault. The raw token is only read by
-- pg_cron; the Edge Function verifies its SHA-256 digest through a service-role-only RPC.
DO $block$
DECLARE
  v_cleanup_token text;
BEGIN
  SELECT decrypted_secret INTO v_cleanup_token
  FROM vault.decrypted_secrets
  WHERE name = 'tikora_stories_cleanup_token';

  IF v_cleanup_token IS NULL THEN
    v_cleanup_token := encode(extensions.gen_random_bytes(32), 'hex');
    PERFORM vault.create_secret(
      v_cleanup_token,
      'tikora_stories_cleanup_token',
      'Private bearer token used only by the scheduled Tikora expired-story cleanup job.'
    );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM vault.secrets WHERE name = 'tikora_stories_cleanup_token_sha256'
  ) THEN
    PERFORM vault.create_secret(
      encode(extensions.digest(v_cleanup_token, 'sha256'), 'hex'),
      'tikora_stories_cleanup_token_sha256',
      'SHA-256 verifier for the scheduled Tikora expired-story cleanup bearer token.'
    );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM vault.secrets WHERE name = 'tikora_supabase_publishable_key'
  ) THEN
    PERFORM vault.create_secret(
      'sb_publishable_GFKf1lypvIpL92Ao-CLj2Q_Y_loD2SV',
      'tikora_supabase_publishable_key',
      'Public Supabase publishable key used by the internal scheduled cleanup request.'
    );
  END IF;
END
$block$;

CREATE OR REPLACE FUNCTION public.verify_tikora_stories_cleanup_secret(p_secret text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
SET row_security = 'off'
AS $function$
  SELECT COALESCE(
    p_secret IS NOT NULL
    AND length(p_secret) = 64
    AND EXISTS (
      SELECT 1
      FROM vault.decrypted_secrets s
      WHERE s.name = 'tikora_stories_cleanup_token_sha256'
        AND s.decrypted_secret = encode(extensions.digest(p_secret, 'sha256'), 'hex')
    ),
    false
  );
$function$;

REVOKE ALL ON FUNCTION public.verify_tikora_stories_cleanup_secret(text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.verify_tikora_stories_cleanup_secret(text)
  TO service_role;

COMMENT ON FUNCTION public.verify_tikora_stories_cleanup_secret(text)
  IS 'Internal service-role-only verifier for the scheduled expired-story cleanup job.';

SELECT cron.unschedule(jobid)
FROM cron.job
WHERE jobname = 'tikora-cleanup-expired-stories';

SELECT cron.schedule(
  'tikora-cleanup-expired-stories',
  '*/15 * * * *',
  $cron$
    SELECT net.http_post(
      url := 'https://wqakxkumflxptmhwktoz.supabase.co/functions/v1/cleanup-expired-stories',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'apikey', (
          SELECT decrypted_secret
          FROM vault.decrypted_secrets
          WHERE name = 'tikora_supabase_publishable_key'
        ),
        'Authorization', 'Bearer ' || (
          SELECT decrypted_secret
          FROM vault.decrypted_secrets
          WHERE name = 'tikora_stories_cleanup_token'
        )
      ),
      body := '{}'::jsonb,
      timeout_milliseconds := 30000
    );
  $cron$
);
