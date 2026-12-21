-- Keep the public Tikora site URL in Vault so server-side checkout functions
-- do not depend on a manually managed Edge Function environment variable.
DO $block$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM vault.secrets WHERE name = 'tikora_app_url') THEN
    PERFORM vault.create_secret(
      'https://tikora-88n5.onrender.com',
      'tikora_app_url',
      'Public HTTPS URL for the live Tikora Render static site; used for secure PayPal checkout return and cancel URLs.'
    );
  END IF;
END
$block$;

CREATE OR REPLACE FUNCTION public.get_tikora_app_url()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
SET row_security = 'off'
AS $function$
  SELECT nullif((
    SELECT decrypted_secret
    FROM vault.decrypted_secrets
    WHERE name = 'tikora_app_url'
  ), '');
$function$;

REVOKE ALL ON FUNCTION public.get_tikora_app_url()
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_tikora_app_url()
  TO service_role;

COMMENT ON FUNCTION public.get_tikora_app_url()
  IS 'Internal service-role-only lookup for Tikora’s public HTTPS app URL stored in Supabase Vault.';
