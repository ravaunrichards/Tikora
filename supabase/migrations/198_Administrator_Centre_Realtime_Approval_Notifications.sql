begin;
grant select on public.tikora_admin_portal_action_requests to authenticated;
drop policy if exists tikora_admin_portal_action_requests_realtime_select on public.tikora_admin_portal_action_requests;
create policy tikora_admin_portal_action_requests_realtime_select
 on public.tikora_admin_portal_action_requests for select to authenticated
 using (public.tikora_admin_portal_is_owner() or requester_user_id=auth.uid());

grant select on public.tikora_admin_portal_audit to authenticated;
drop policy if exists tikora_admin_portal_audit_realtime_select on public.tikora_admin_portal_audit;
create policy tikora_admin_portal_audit_realtime_select
 on public.tikora_admin_portal_audit for select to authenticated
 using (public.tikora_admin_portal_is_owner());

do $$
begin
 if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='tikora_admin_portal_action_requests') then
  alter publication supabase_realtime add table public.tikora_admin_portal_action_requests;
 end if;
 if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='tikora_admin_portal_audit') then
  alter publication supabase_realtime add table public.tikora_admin_portal_audit;
 end if;
end $$;
commit;