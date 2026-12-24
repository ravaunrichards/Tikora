-- Automatically reconcile LIVE database rows with LiveKit after a host disconnects
-- unexpectedly. A room is ended when it no longer exists at LiveKit, or when its
-- host has been absent continuously for five minutes.
ALTER TABLE public.live_rooms
  ADD COLUMN IF NOT EXISTS last_host_seen_at timestamptz;

UPDATE public.live_rooms
SET last_host_seen_at = COALESCE(started_at, created_at)
WHERE status = 'live' AND last_host_seen_at IS NULL;

CREATE INDEX IF NOT EXISTS live_rooms_live_host_seen_idx
  ON public.live_rooms (last_host_seen_at)
  WHERE status = 'live';

DO $block$
DECLARE
  v_token text;
BEGIN
  SELECT decrypted_secret INTO v_token
  FROM vault.decrypted_secrets
  WHERE name = 'tikora_live_room_cleanup_token';

  IF v_token IS NULL THEN
    v_token := encode(extensions.gen_random_bytes(32), 'hex');
    PERFORM vault.create_secret(
      v_token,
      'tikora_live_room_cleanup_token',
      'Private bearer token used only by the scheduled Tikora stale LIVE room cleanup job.'
    );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM vault.secrets WHERE name = 'tikora_live_room_cleanup_token_sha256'
  ) THEN
    PERFORM vault.create_secret(
      encode(extensions.digest(v_token, 'sha256'), 'hex'),
      'tikora_live_room_cleanup_token_sha256',
      'SHA-256 verifier for the scheduled Tikora stale LIVE room cleanup bearer token.'
    );
  END IF;
END
$block$;

CREATE OR REPLACE FUNCTION public.verify_tikora_live_room_cleanup_secret(p_secret text)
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
      SELECT 1 FROM vault.decrypted_secrets s
      WHERE s.name = 'tikora_live_room_cleanup_token_sha256'
        AND s.decrypted_secret = encode(extensions.digest(p_secret, 'sha256'), 'hex')
    ),
    false
  );
$function$;

REVOKE ALL ON FUNCTION public.verify_tikora_live_room_cleanup_secret(text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.verify_tikora_live_room_cleanup_secret(text)
  TO service_role;

COMMENT ON FUNCTION public.verify_tikora_live_room_cleanup_secret(text)
  IS 'Internal service-role-only verifier for scheduled stale LIVE room cleanup.';

SELECT cron.unschedule(jobid)
FROM cron.job
WHERE jobname = 'tikora-cleanup-stale-live-rooms';

SELECT cron.schedule(
  'tikora-cleanup-stale-live-rooms',
  '* * * * *',
  $cron$
    SELECT net.http_post(
      url := 'https://wqakxkumflxptmhwktoz.supabase.co/functions/v1/cleanup-stale-live-rooms',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'apikey', (
          SELECT decrypted_secret FROM vault.decrypted_secrets
          WHERE name = 'tikora_supabase_publishable_key'
        ),
        'Authorization', 'Bearer ' || (
          SELECT decrypted_secret FROM vault.decrypted_secrets
          WHERE name = 'tikora_live_room_cleanup_token'
        )
      ),
      body := '{}'::jsonb,
      timeout_milliseconds := 55000
    );
  $cron$
);
