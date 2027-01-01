-- Tikora migration 257: in-app notifications for Family and Legacy Contact
-- Native Supabase version: 20270101084500

create or replace function private.notify_tikora_family_invitation()
returns trigger
language plpgsql
security definer
set search_path = ''
set row_security = off
as $function$
declare
  v_group_name text;
  v_inviter_username text;
begin
  select g.name into v_group_name
  from public.tikora_family_groups g
  where g.id = new.group_id;

  select p.username into v_inviter_username
  from public.profiles p
  where p.id = new.invited_by;

  insert into public.user_notifications (user_id, notification_type, title, body, reference_id)
  values (
    new.invitee_user_id,
    'family_invitation',
    'TIKORA Family invitation',
    coalesce('@' || v_inviter_username, 'A TIKORA member') ||
      ' invited you to join ' || coalesce(v_group_name, 'a TIKORA Family group') ||
      '. Review the invitation in Settings.',
    new.id
  );
  return new;
end;
$function$;

create or replace function private.notify_tikora_family_invitation_response()
returns trigger
language plpgsql
security definer
set search_path = ''
set row_security = off
as $function$
declare
  v_invitee_username text;
begin
  if old.status = 'pending' and new.status in ('accepted', 'declined') then
    select p.username into v_invitee_username
    from public.profiles p
    where p.id = new.invitee_user_id;

    insert into public.user_notifications (user_id, notification_type, title, body, reference_id)
    values (
      new.invited_by,
      'family_invitation_response',
      'TIKORA Family invitation response',
      coalesce('@' || v_invitee_username, 'A TIKORA member') ||
        case when new.status = 'accepted' then ' accepted' else ' declined' end ||
        ' your Family invitation.',
      new.id
    );
  end if;
  return new;
end;
$function$;

create or replace function private.notify_tikora_legacy_contact_nomination()
returns trigger
language plpgsql
security definer
set search_path = ''
set row_security = off
as $function$
declare
  v_owner_username text;
begin
  if new.legacy_contact_user_id is not null
    and new.contact_consent_status = 'pending'
    and (
      tg_op = 'INSERT'
      or new.legacy_contact_user_id is distinct from old.legacy_contact_user_id
      or old.contact_consent_status in ('accepted', 'declined')
    ) then
    select p.username into v_owner_username
    from public.profiles p
    where p.id = new.user_id;

    insert into public.user_notifications (user_id, notification_type, title, body, reference_id)
    values (
      new.legacy_contact_user_id,
      'legacy_contact_invitation',
      'Legacy Contact request',
      coalesce('@' || v_owner_username, 'A TIKORA member') ||
        ' nominated you as their TIKORA Legacy Contact. Review the request in Account Legacy settings.',
      new.user_id
    );
  end if;
  return new;
end;
$function$;

create or replace function private.notify_tikora_legacy_contact_response()
returns trigger
language plpgsql
security definer
set search_path = ''
set row_security = off
as $function$
declare
  v_contact_username text;
begin
  if old.contact_consent_status = 'pending'
    and new.contact_consent_status in ('accepted', 'declined') then
    select p.username into v_contact_username
    from public.profiles p
    where p.id = new.legacy_contact_user_id;

    insert into public.user_notifications (user_id, notification_type, title, body, reference_id)
    values (
      new.user_id,
      'legacy_contact_response',
      'Legacy Contact response',
      coalesce('@' || v_contact_username, 'Your nominated contact') ||
        case when new.contact_consent_status = 'accepted' then ' accepted' else ' declined' end ||
        ' your Legacy Contact nomination.',
      new.user_id
    );
  end if;
  return new;
end;
$function$;

revoke all on function private.notify_tikora_family_invitation() from public, anon, authenticated;
revoke all on function private.notify_tikora_family_invitation_response() from public, anon, authenticated;
revoke all on function private.notify_tikora_legacy_contact_nomination() from public, anon, authenticated;
revoke all on function private.notify_tikora_legacy_contact_response() from public, anon, authenticated;

create trigger notify_tikora_family_invitation
  after insert on public.tikora_family_invitations
  for each row execute function private.notify_tikora_family_invitation();

create trigger notify_tikora_family_invitation_response
  after update of status on public.tikora_family_invitations
  for each row execute function private.notify_tikora_family_invitation_response();

create trigger notify_tikora_legacy_contact_nomination
  after insert or update of legacy_contact_user_id, instructions on public.account_legacy_contacts
  for each row execute function private.notify_tikora_legacy_contact_nomination();

create trigger notify_tikora_legacy_contact_response
  after update of contact_consent_status on public.account_legacy_contacts
  for each row execute function private.notify_tikora_legacy_contact_response();
