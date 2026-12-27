-- Tikora migration 226: Tikora Network Gateway Revocation
-- Native Supabase version: 20261227230014
-- Revoke active/pending/offline gateways through an owner/admin-only audited RPC.

create or replace function public.tikora_network_revoke_gateway(
  p_workspace_id uuid,
  p_gateway_id uuid,
  p_reason text default null
)
returns boolean
language plpgsql
security definer
set search_path = ''
set row_security = off
as $revoke_network_gateway$
declare
  v_user_id uuid := auth.uid();
  v_gateway_status text;
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
begin
  if v_user_id is null then
    raise exception 'Sign in to revoke a Network gateway' using errcode = '42501';
  end if;
  if p_workspace_id is null or p_gateway_id is null then
    raise exception 'A workspace and gateway are required' using errcode = '22023';
  end if;
  if v_reason is not null and char_length(v_reason) > 280 then
    raise exception 'Gateway revocation reason must be 280 characters or fewer'
      using errcode = '22023';
  end if;
  if not tikora_network_private.tikora_network_has_workspace_role(
    p_workspace_id, array['owner','admin']::text[]
  ) then
    raise exception 'You do not have permission to revoke gateways in this workspace'
      using errcode = '42501';
  end if;

  select g.status into v_gateway_status
    from public.tikora_network_gateways g
   where g.workspace_id = p_workspace_id
     and g.id = p_gateway_id
   for update;

  if not found then
    raise exception 'Gateway not found in this workspace' using errcode = 'P0002';
  end if;
  if v_gateway_status = 'revoked' then
    return false;
  end if;

  update public.tikora_network_gateways
     set status = 'revoked',
         revoked_at = coalesce(revoked_at, now()),
         updated_at = now()
   where workspace_id = p_workspace_id
     and id = p_gateway_id;

  insert into public.tikora_network_audit_events(
    workspace_id, actor_user_id, gateway_id, event_key, target_type, target_id, details
  )
  values (
    p_workspace_id, v_user_id, p_gateway_id, 'gateway.revoked', 'gateway',
    p_gateway_id::text,
    jsonb_build_object('previous_status', v_gateway_status, 'reason', v_reason, 'revoked_at', now())
  );
  return true;
end;
$revoke_network_gateway$;

revoke all on function public.tikora_network_revoke_gateway(uuid, uuid, text) from public, anon;
grant execute on function public.tikora_network_revoke_gateway(uuid, uuid, text) to authenticated;

comment on function public.tikora_network_revoke_gateway(uuid, uuid, text)
  is 'Owner/admin-only, idempotent gateway revocation with an audit event. It does not delete telemetry or reactivate the gateway.';
