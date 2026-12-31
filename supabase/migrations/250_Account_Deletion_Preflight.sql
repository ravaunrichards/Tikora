-- Prevent permanent account deletion from removing media before discovering
-- retained records that would block deletion of auth.users/profiles.
-- This is a service-role-only preflight; it does not mutate any user data.

create or replace function public.preflight_tikora_account_deletion(p_user_id uuid)
returns table (
  blocking_table text,
  blocking_column text,
  delete_rule text
)
language plpgsql
security definer
set search_path = ''
set row_security = off
as $function$
declare
  v_fk record;
  v_exists boolean;
begin
  if auth.role() is distinct from 'service_role' then
    raise exception 'Service role required';
  end if;

  if p_user_id is null then
    raise exception 'User id is required';
  end if;

  for v_fk in
    select
      ns.nspname as schema_name,
      rel.relname as table_name,
      att.attname as column_name,
      case con.confdeltype
        when 'a' then 'NO ACTION'
        when 'r' then 'RESTRICT'
      end as delete_rule
    from pg_constraint con
    join pg_class rel on rel.oid = con.conrelid
    join pg_namespace ns on ns.oid = rel.relnamespace
    join pg_attribute att
      on att.attrelid = con.conrelid
     and att.attnum = con.conkey[1]
    where con.contype = 'f'
      and con.confrelid in ('auth.users'::regclass, 'public.profiles'::regclass)
      and con.confdeltype in ('a', 'r')
      and array_length(con.conkey, 1) = 1
      and ns.nspname not in ('pg_catalog', 'information_schema')
    order by ns.nspname, rel.relname, att.attname
  loop
    execute format(
      'select exists (select 1 from %I.%I where %I = $1)',
      v_fk.schema_name,
      v_fk.table_name,
      v_fk.column_name
    )
    into v_exists
    using p_user_id;

    if v_exists then
      blocking_table := v_fk.schema_name || '.' || v_fk.table_name;
      blocking_column := v_fk.column_name;
      delete_rule := v_fk.delete_rule;
      return next;
    end if;
  end loop;
end;
$function$;

revoke all on function public.preflight_tikora_account_deletion(uuid) from public, anon, authenticated;
grant execute on function public.preflight_tikora_account_deletion(uuid) to service_role;

comment on function public.preflight_tikora_account_deletion(uuid) is
  'Read-only service-role preflight for permanent account deletion. Returns existing NO ACTION/RESTRICT foreign-key references before any media cleanup.';
