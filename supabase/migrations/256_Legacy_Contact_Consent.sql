-- Tikora migration 256: Legacy Contact consent
-- Native Supabase version: 20270101082500
-- The nomination is not an account-access grant or an automatic memorialization instruction.

alter table public.account_legacy_contacts
  add column if not exists contact_consent_status text not null default 'none',
  add column if not exists contact_accepted_at timestamptz;

update public.account_legacy_contacts
set contact_consent_status = case
  when legacy_contact_user_id is null then 'none'
  else 'pending'
end
where contact_consent_status = 'none'
  and legacy_contact_user_id is not null;

alter table public.account_legacy_contacts
  add constraint account_legacy_contacts_consent_status_check
  check (contact_consent_status in ('none', 'pending', 'accepted', 'declined'));

alter table public.account_legacy_contacts
  add constraint account_legacy_contacts_accepted_timestamp_check
  check ((contact_consent_status = 'accepted' and contact_accepted_at is not null) or contact_consent_status <> 'accepted');

alter table public.account_legacy_contacts
  add constraint account_legacy_contacts_consent_consistency_check
  check (
    (legacy_contact_user_id is null and contact_consent_status = 'none' and contact_accepted_at is null)
    or
    (legacy_contact_user_id is not null and contact_consent_status in ('pending', 'accepted', 'declined'))
  );

create or replace function private.sync_tikora_legacy_contact_consent()
returns trigger
language plpgsql
set search_path = ''
as $function$
begin
  if new.legacy_contact_user_id is null then
    new.contact_consent_status := 'none';
    new.contact_accepted_at := null;
  elsif tg_op = 'INSERT'
    or new.legacy_contact_user_id is distinct from old.legacy_contact_user_id
    or old.contact_consent_status in ('accepted', 'declined') then
    new.contact_consent_status := 'pending';
    new.contact_accepted_at := null;
  end if;
  return new;
end;
$function$;

revoke all on function private.sync_tikora_legacy_contact_consent() from public, anon, authenticated;

create trigger sync_tikora_legacy_contact_consent
  before insert or update of legacy_contact_user_id, instructions on public.account_legacy_contacts
  for each row execute function private.sync_tikora_legacy_contact_consent();

create policy account_legacy_contacts_contact_read
  on public.account_legacy_contacts for select to authenticated
  using (legacy_contact_user_id = (select auth.uid()));

create policy account_legacy_contacts_contact_consent_update
  on public.account_legacy_contacts for update to authenticated
  using (
    legacy_contact_user_id = (select auth.uid())
    and contact_consent_status = 'pending'
  )
  with check (
    legacy_contact_user_id = (select auth.uid())
    and contact_consent_status in ('accepted', 'declined')
  );

grant update (contact_consent_status, contact_accepted_at)
  on public.account_legacy_contacts to authenticated;

comment on column public.account_legacy_contacts.contact_consent_status is
  'Nomination consent state. Acceptance does not grant account access or authorize transfer, withdrawal or automatic memorialization.';
