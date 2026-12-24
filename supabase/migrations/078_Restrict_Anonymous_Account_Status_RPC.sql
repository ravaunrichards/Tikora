-- This helper is for signed-in account-to-account checks, not public account enumeration.
revoke execute on function public.is_tikora_user_blocked(uuid) from anon;
