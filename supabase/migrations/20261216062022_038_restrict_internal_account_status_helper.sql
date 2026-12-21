-- This SECURITY DEFINER helper is used internally by owner-executed RPCs.
-- Do not expose account lifecycle state as a direct public RPC.
REVOKE ALL ON FUNCTION public.is_tikora_account_active(uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.is_tikora_account_active(uuid)
  TO service_role;
