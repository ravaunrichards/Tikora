-- Supabase migrations normally run as postgres, but dashboard and tooling
-- workflows may create future functions as supabase_admin. Harden both owners.
-- Existing function grants are intentionally unchanged.
ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public
  REVOKE EXECUTE ON FUNCTIONS FROM anon, authenticated;

-- Verify neither privileged owner can accidentally expose future RPCs.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
      FROM pg_default_acl AS defaults
      CROSS JOIN LATERAL aclexplode(defaults.defaclacl) AS privilege
     WHERE defaults.defaclrole IN ('postgres'::regrole, 'supabase_admin'::regrole)
       AND defaults.defaclnamespace = 'public'::regnamespace
       AND defaults.defaclobjtype = 'f'
       AND privilege.grantee IN ('anon'::regrole, 'authenticated'::regrole)
       AND privilege.privilege_type = 'EXECUTE'
  ) THEN
    RAISE EXCEPTION 'Public function default EXECUTE privileges remain granted to anon or authenticated for postgres or supabase_admin';
  END IF;
END
$$;

-- Preserve the existing explicit function grants, but keep the sensitive
-- SECURITY DEFINER surface guarded against accidental regressions.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
      FROM pg_proc AS proc
      JOIN pg_namespace AS ns ON ns.oid = proc.pronamespace
     WHERE ns.nspname = 'public'
       AND proc.prosecdef
       AND (
         has_function_privilege('anon', proc.oid, 'EXECUTE')
         OR has_function_privilege('authenticated', proc.oid, 'EXECUTE')
       )
       AND NOT coalesce(array_to_string(proc.proconfig, ','), '') ILIKE '%search_path%'
  ) THEN
    RAISE EXCEPTION 'An exposed SECURITY DEFINER function is missing a pinned search_path';
  END IF;

  IF EXISTS (
    SELECT 1
      FROM pg_proc AS proc
      JOIN pg_namespace AS ns ON ns.oid = proc.pronamespace
     WHERE ns.nspname = 'public'
       AND proc.prosecdef
       AND proc.proname LIKE 'admin_%'
       AND has_function_privilege('authenticated', proc.oid, 'EXECUTE')
       AND position('require_tikora_admin' IN lower(pg_get_functiondef(proc.oid))) = 0
       AND position('super_admin' IN lower(pg_get_functiondef(proc.oid))) = 0
  ) THEN
    RAISE EXCEPTION 'An authenticated SECURITY DEFINER admin RPC is missing an explicit admin authorization guard';
  END IF;
END
$$;
