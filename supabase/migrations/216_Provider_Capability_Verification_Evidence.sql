-- 216: Capability verification evidence and internal-provider readiness handling.
begin;

alter table public.payment_provider_capabilities
  add column if not exists verification_evidence_ref text,
  add column if not exists verified_by uuid references auth.users(id) on delete set null;

create or replace function public.admin_portal_record_provider_capability_test(
  p_provider_id text,
  p_capability text,
  p_test_passed boolean,
  p_evidence_ref text,
  p_verification_notes text default null
)
returns boolean
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_evidence text := nullif(btrim(coalesce(p_evidence_ref,'')),'');
begin
  if not public.tikora_admin_portal_is_owner() then
    raise exception 'Owner authorization required' using errcode = '42501';
  end if;
  if p_provider_id is null or p_capability is null or p_test_passed is null or
     v_evidence is null or char_length(v_evidence) not between 8 and 500 then
    raise exception 'Provider, capability, test result and evidence reference are required';
  end if;
  if p_verification_notes is not null and char_length(p_verification_notes) > 1000 then
    raise exception 'Verification notes are too long';
  end if;

  update public.payment_provider_capabilities
  set activation_status = case when p_test_passed then 'verified' else 'testing' end,
      last_test_status = case when p_test_passed then 'passed' else 'failed' end,
      verified_at = case when p_test_passed then now() else null end,
      verified_by = case when p_test_passed then auth.uid() else null end,
      verification_evidence_ref = v_evidence,
      updated_at = now()
  where provider_id = p_provider_id and capability = p_capability and adapter_available;

  if not found then
    raise exception 'Provider capability is missing or its adapter is not available';
  end if;

  if p_provider_id = 'tikora-internal' then
    update public.payment_provider_activation
    set enabled = false,
        adapter_available = true,
        directory_enabled = false,
        credentials_configured = p_test_passed,
        activation_status = case when p_test_passed then 'verified' else 'testing' end,
        last_test_status = case when p_test_passed then 'passed' else 'failed' end,
        last_test_at = now(),
        verified_at = case when p_test_passed then now() else null end,
        updated_at = now()
    where provider_id = 'tikora-internal';
  end if;

  insert into public.payment_provider_admin_events(provider_id,actor_user_id,action,details)
  values(p_provider_id,auth.uid(),'merchant_preferences_saved',jsonb_build_object(
    'action','capability_test_recorded','capability',p_capability,
    'test_passed',p_test_passed,'evidence_ref',v_evidence,
    'verification_notes',p_verification_notes
  ));
  return true;
end;
$$;

revoke all on function public.admin_portal_record_provider_capability_test(text,text,boolean,text,text) from public, anon;
grant execute on function public.admin_portal_record_provider_capability_test(text,text,boolean,text,text) to authenticated;

comment on column public.payment_provider_capabilities.verification_evidence_ref is
  'Owner-entered reference to independently retained test evidence; never a credential or secret.';
comment on function public.admin_portal_record_provider_capability_test(text,text,boolean,text,text) is
  'Owner records capability-specific test evidence. A passed test alone does not enable the capability; the separate activation gate still applies.';

commit;
