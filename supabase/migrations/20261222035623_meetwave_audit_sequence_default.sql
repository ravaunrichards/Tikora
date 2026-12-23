create sequence if not exists public.mw_meeting_audit_id_seq;
alter table public.mw_meeting_audit alter column id set default nextval('public.mw_meeting_audit_id_seq');
select setval('public.mw_meeting_audit_id_seq', coalesce((select max(id) from public.mw_meeting_audit),0)+1, false);
alter sequence public.mw_meeting_audit_id_seq owned by public.mw_meeting_audit.id;