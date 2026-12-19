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
