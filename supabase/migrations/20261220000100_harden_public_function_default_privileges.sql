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
