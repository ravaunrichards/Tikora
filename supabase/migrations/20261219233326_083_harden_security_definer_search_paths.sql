-- Reproduce the production hardening of SECURITY DEFINER function search paths.
-- Functions that already pin a search_path are preserved; only unpinned functions
-- in the exposed public schema are updated. This is idempotent on production, where
-- the corresponding hardening migration has already been applied.
DO $$
DECLARE
  target record;
BEGIN
  FOR target IN
    SELECT p.oid::regprocedure AS signature
      FROM pg_proc p
      JOIN pg_namespace n ON n.oid = p.pronamespace
     WHERE n.nspname = 'public'
       AND p.prosecdef
       AND NOT EXISTS (
         SELECT 1 FROM unnest(coalesce(p.proconfig, ARRAY[]::text[])) AS setting
          WHERE setting LIKE 'search_path=%'
       )
  LOOP
    EXECUTE format('ALTER FUNCTION %s SET search_path = %L', target.signature, '');
  END LOOP;
END
$$;
