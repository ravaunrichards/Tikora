-- Remove non-application table privileges accidentally inherited by public client roles.
-- RLS controls row access; it does not replace PostgreSQL table-level privileges.
-- Keep existing SELECT/INSERT/UPDATE/DELETE grants intact, but clients must never
-- receive TRUNCATE, REFERENCES, TRIGGER, or MAINTAIN on application tables.

begin;

revoke truncate, references, trigger, maintain
  on all tables in schema public
  from anon, authenticated;

-- Supabase databases can create public tables as either postgres or supabase_admin.
-- Correct both owners' defaults so future tables do not regain these privileges.
alter default privileges for role postgres in schema public
  revoke truncate, references, trigger, maintain on tables from anon, authenticated;

alter default privileges for role supabase_admin in schema public
  revoke truncate, references, trigger, maintain on tables from anon, authenticated;

do $$
declare
  unsafe_table text;
begin
  select format('%I.%I', n.nspname, c.relname)
    into unsafe_table
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public'
    and c.relkind in ('r', 'p')
    and (
      has_table_privilege('anon', c.oid, 'TRUNCATE')
      or has_table_privilege('anon', c.oid, 'REFERENCES')
      or has_table_privilege('anon', c.oid, 'TRIGGER')
      or has_table_privilege('anon', c.oid, 'MAINTAIN')
      or has_table_privilege('authenticated', c.oid, 'TRUNCATE')
      or has_table_privilege('authenticated', c.oid, 'REFERENCES')
      or has_table_privilege('authenticated', c.oid, 'TRIGGER')
      or has_table_privilege('authenticated', c.oid, 'MAINTAIN')
    )
  limit 1;

  if unsafe_table is not null then
    raise exception 'Public client role retains excessive table privileges on %', unsafe_table;
  end if;

  if exists (
    select 1
    from pg_default_acl d
    join pg_namespace n on n.oid = d.defaclnamespace
    cross join lateral aclexplode(d.defaclacl) a
    where n.nspname = 'public'
      and d.defaclobjtype = 'r'
      and a.grantee in ('anon'::regrole, 'authenticated'::regrole)
      and a.privilege_type in ('TRUNCATE', 'REFERENCES', 'TRIGGER', 'MAINTAIN')
  ) then
    raise exception 'Public table default privileges still grant excessive client privileges';
  end if;
end
$$;

commit;
