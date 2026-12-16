-- Harden the pre-existing project-level RLS event-trigger helper.
-- Event triggers invoke their registered function internally; API roles do not
-- need EXECUTE permission. Keep the trigger intact while removing public RPC ACLs.
do $tikora_harden$
begin
  if to_regprocedure('public.rls_auto_enable()') is not null then
    execute 'revoke all on function public.rls_auto_enable() from public, anon, authenticated, service_role';
  end if;
end;
$tikora_harden$;
