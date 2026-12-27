-- 213: PayPal payout capability gates and owner-only capability controls.
-- The payout adapter is implemented in code but remains disabled until separately tested
-- and verified. Existing PayPal checkout configuration and activation are not changed.

begin;

update public.payment_provider_capabilities
set adapter_available = true, updated_at = now()
where provider_id = 'paypal' and capability = 'payout';

-- The audit table uses FORCE RLS. Allow the owner-only security-definer RPCs
-- to append audit events while keeping direct table access revoked.
drop policy if exists "owner can record payment provider admin events" on public.payment_provider_admin_events;
create policy "owner can record payment provider admin events"
  on public.payment_provider_admin_events for insert to public
  with check (public.tikora_admin_portal_is_owner());

create or replace function public.admin_portal_set_provider_capability_enabled(
  p_provider_id text,
  p_capability text,
  p_enabled boolean
)
returns boolean
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
begin
  if not public.tikora_admin_portal_is_owner() then
    raise exception 'Owner authorization required' using errcode = '42501';
  end if;
  if p_provider_id is null or p_capability is null or p_enabled is null then
    raise exception 'Provider, capability and enabled state are required';
  end if;

  if p_enabled and not exists (
    select 1
    from public.payment_provider_capabilities c
    join public.payment_provider_activation p using (provider_id)
    where c.provider_id = p_provider_id
      and c.capability = p_capability
      and c.adapter_available
      and c.activation_status = 'verified'
      and c.last_test_status = 'passed'
      and c.verified_at is not null
      and (p_provider_id = 'tikora-internal' or p.credentials_configured)
      and p.activation_status = 'verified'
      and p.last_test_status = 'passed'
      and p.verified_at is not null
  ) then
    raise exception 'Capability activation is blocked until its adapter, provider credentials, independent verification and tests are complete';
  end if;

  update public.payment_provider_capabilities
  set enabled = p_enabled, updated_at = now()
  where provider_id = p_provider_id and capability = p_capability;

  if not found then
    raise exception 'Provider capability was not found';
  end if;

  insert into public.payment_provider_admin_events(provider_id, actor_user_id, action, details)
  values (
    p_provider_id,
    auth.uid(),
    'merchant_preferences_saved',
    jsonb_build_object('capability', p_capability, 'enabled', p_enabled)
  );
  return true;
end;
$$;

revoke all on function public.admin_portal_set_provider_capability_enabled(text,text,boolean) from public, anon;
grant execute on function public.admin_portal_set_provider_capability_enabled(text,text,boolean) to authenticated;

comment on function public.admin_portal_set_provider_capability_enabled(text,text,boolean) is
  'Owner-only capability activation; requires adapter availability, provider credentials, verified status and passed tests for both capability and provider.';

commit;
