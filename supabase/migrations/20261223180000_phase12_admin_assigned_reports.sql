-- Phase 12B.6: department-scoped, read-only report access.
-- The legacy admin_list_reports() contract remains unchanged for legacy admins.
-- Department staff receive only report rows for which they hold an exact resource grant.

begin;

create or replace function public.admin_list_assigned_reports()
returns table (
  report_id uuid,
  reporter_id uuid,
  reporter_name text,
  reported_user_id uuid,
  reported_name text,
  reason text,
  details text,
  source text,
  status text,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = ''
set row_security = off
as $$
  select
    r.id,
    r.reporter_id,
    coalesce(rp.display_name, rp.username, 'Tikora user'),
    r.reported_user_id,
    coalesce(tp.display_name, tp.username, 'Tikora user'),
    r.reason,
    r.details,
    r.source,
    r.status,
    r.created_at
  from public.tikora_user_reports r
  left join public.profiles rp on rp.id = r.reporter_id
  left join public.profiles tp on tp.id = r.reported_user_id
  where auth.uid() is not null
    and public.tikora_admin_has_permission(
      'reports.case.read',
      'resource',
      r.id
    )
  order by
    case when r.status = 'open' then 0
         when r.status = 'reviewing' then 1
         else 2 end,
    r.created_at desc
  limit 200;
$$;

revoke all on function public.admin_list_assigned_reports() from public, anon;
grant execute on function public.admin_list_assigned_reports() to authenticated;

comment on function public.admin_list_assigned_reports() is
  'Returns at most 200 reports individually authorised by reports.case.read against each exact report resource UUID. Does not replace the legacy all-admin report RPC.';

commit;
