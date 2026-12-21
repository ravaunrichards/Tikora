-- Keep the scheduled LIVE cleanup request aligned with the function's private-header auth.
-- The opaque cleanup secret must never be sent as a Supabase Authorization bearer JWT.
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
        'x-tikora-cleanup-token', (
          SELECT decrypted_secret FROM vault.decrypted_secrets
          WHERE name = 'tikora_live_room_cleanup_token'
        )
      ),
      body := '{}'::jsonb,
      timeout_milliseconds := 55000
    );
  $cron$
);
