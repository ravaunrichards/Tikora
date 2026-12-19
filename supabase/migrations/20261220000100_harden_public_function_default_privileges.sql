-- Prevent newly-created public-schema functions from becoming callable by
-- ordinary client roles merely because PostgreSQL grants EXECUTE by default.
--
-- Existing function grants are intentionally unchanged: Tikora has public
-- leaderboard RPCs, user-scoped RPCs, and administrator RPCs whose authorization
-- is enforced inside their SECURITY DEFINER bodies. Revoke only the default
-- grants for future functions created by the migration owner.
--
-- Any future client-facing RPC must explicitly GRANT EXECUTE to the intended
-- role(s) in its own migration after its authorization and RLS behavior are tested.
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE EXECUTE ON FUNCTIONS FROM anon, authenticated;

-- Fail the migration immediately if the new defaults did not take effect.
DO $$
DECLARE
  function_acl aclitem[];
BEGIN
  SELECT defaclacl
    INTO function_acl
    FROM pg_default_acl
   WHERE defaclrole = 'postgres'::regrole
     AND defaclnamespace = 'public'::regnamespace
     AND defaclobjtype = 'f';

  IF function_acl IS NULL OR EXISTS (
    SELECT 1
      FROM aclexplode(function_acl) AS privilege
     WHERE privilege.grantee IN ('anon'::regrole, 'authenticated'::regrole)
       AND privilege.privilege_type = 'EXECUTE'
  ) THEN
    RAISE EXCEPTION 'Public function default EXECUTE privileges remain granted to anon or authenticated';
  END IF;
END
$$;

-- Guard the existing SECURITY DEFINER surface against future regressions.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
      FROM pg_proc AS function
      JOIN pg_namespace AS schema ON schema.oid = function.pronamespace
     WHERE schema.nspname = 'public'
       AND function.prosecdef
       AND (
         has_function_privilege('anon', function.oid, 'EXECUTE')
         OR has_function_privilege('authenticated', function.oid, 'EXECUTE')
       )
       AND NOT coalesce(array_to_string(function.proconfig, ','), '') ILIKE '%search_path%'
  ) THEN
    RAISE EXCEPTION 'An exposed SECURITY DEFINER function is missing a pinned search_path';
  END IF;

  IF EXISTS (
    SELECT 1
      FROM pg_proc AS function
      JOIN pg_namespace AS schema ON schema.oid = function.pronamespace
     WHERE schema.nspname = 'public'
       AND function.prosecdef
       AND function.proname LIKE 'admin_%'
       AND has_function_privilege('authenticated', function.oid, 'EXECUTE')
       AND position('require_tikora_admin' IN lower(pg_get_functiondef(function.oid))) = 0
       AND position('super_admin' IN lower(pg_get_functiondef(function.oid))) = 0
  ) THEN
    RAISE EXCEPTION 'An authenticated SECURITY DEFINER admin RPC is missing an explicit admin authorization guard';
  END IF;
END
$$;
