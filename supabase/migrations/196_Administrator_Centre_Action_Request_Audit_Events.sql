begin;
alter table public.tikora_admin_portal_audit drop constraint if exists tikora_admin_portal_audit_action_check;
alter table public.tikora_admin_portal_audit add constraint tikora_admin_portal_audit_action_check
 check(action in ('organization.created','member.granted','member.updated','member.revoked','action_request.submitted','action_request.approved','action_request.rejected'));
commit;