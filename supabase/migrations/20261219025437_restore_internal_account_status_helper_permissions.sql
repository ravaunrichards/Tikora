-- Restore the intended internal-only access model for account lifecycle state.
-- This helper is called by owner-executed SECURITY DEFINER RPCs and must not
-- be exposed as a direct PostgREST RPC to anonymous or authenticated clients.
-- SECURITY DEFINER callers execute nested helper calls as their function owner.
REVOKE ALL ON FUNCTION public.is_tikora_account_active(uuid)
  FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.is_tikora_account_active(uuid)
  TO service_role;
