-- Keep the account lifecycle helper available to RLS without exposing it as a public RPC.
-- The public helper remains restricted to service_role for trusted server-side workflows.

begin;

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to anon, authenticated, service_role;

create or replace function private.is_tikora_account_active(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
set row_security = off
as $function$
  select coalesce((
    select lifecycle.status = 'active'
    from public.account_lifecycle lifecycle
    where lifecycle.user_id = p_user_id
  ), true);
$function$;

revoke all on function private.is_tikora_account_active(uuid) from public;
grant execute on function private.is_tikora_account_active(uuid) to anon, authenticated, service_role;

do $migration$
declare
  policy_row record;
  new_qual text;
  new_check text;
  alter_sql text;
begin
  for policy_row in
    select schemaname, tablename, policyname, qual, with_check
    from pg_policies
    where schemaname = 'public'
      and (
        coalesce(qual, '') like '%is_tikora_account_active%'
        or coalesce(with_check, '') like '%is_tikora_account_active%'
      )
  loop
    new_qual := case when policy_row.qual is null then null
      else regexp_replace(policy_row.qual, '(^|[^.[:alnum:]_])is_tikora_account_active\(', '\1private.is_tikora_account_active(', 'g')
    end;
    new_check := case when policy_row.with_check is null then null
      else regexp_replace(policy_row.with_check, '(^|[^.[:alnum:]_])is_tikora_account_active\(', '\1private.is_tikora_account_active(', 'g')
    end;
    alter_sql := format('alter policy %I on %I.%I', policy_row.policyname, policy_row.schemaname, policy_row.tablename);
    if new_qual is not null then alter_sql := alter_sql || format(' using (%s)', new_qual); end if;
    if new_check is not null then alter_sql := alter_sql || format(' with check (%s)', new_check); end if;
    execute alter_sql;
  end loop;
end;
$migration$;

comment on function private.is_tikora_account_active(uuid) is
  'Private boolean-only account eligibility helper invoked by Tikora RLS policies; not exposed as a PostgREST RPC.';

commit;
