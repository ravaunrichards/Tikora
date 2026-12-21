-- These SECURITY DEFINER routines are PostgreSQL trigger functions, not client RPCs.
-- They are invoked by the posts table triggers and must not be callable through
-- PostgREST by anonymous or authenticated clients. Revoking client EXECUTE does
-- not prevent an already-installed trigger from invoking its trigger function.
REVOKE ALL ON FUNCTION public.enqueue_tikora_licensed_music_usage()
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.enqueue_tikora_video_processing_job()
  FROM PUBLIC, anon, authenticated;

-- Fail closed if either function is missing its trigger or remains client-executable.
DO $$
DECLARE
  target_signature regprocedure;
BEGIN
  FOREACH target_signature IN ARRAY ARRAY[
    'public.enqueue_tikora_licensed_music_usage()'::regprocedure,
    'public.enqueue_tikora_video_processing_job()'::regprocedure
  ]
  LOOP
    IF NOT EXISTS (
      SELECT 1
      FROM pg_trigger
      WHERE tgfoid = target_signature
        AND NOT tgisinternal
    ) THEN
      RAISE EXCEPTION 'Expected application trigger is missing for %', target_signature;
    END IF;

    IF has_function_privilege('anon', target_signature, 'EXECUTE')
       OR has_function_privilege('authenticated', target_signature, 'EXECUTE') THEN
      RAISE EXCEPTION 'Client EXECUTE privilege remains on trigger function %', target_signature;
    END IF;

    IF NOT has_function_privilege('service_role', target_signature, 'EXECUTE') THEN
      RAISE EXCEPTION 'Service role lost required EXECUTE privilege on trigger function %', target_signature;
    END IF;
  END LOOP;
END
$$;
