-- Collapse redundant nested auth.uid() init-plan wrappers introduced by earlier policies.
-- The predicates remain identical and execute auth.uid() once per statement.
do $$
declare
  policy_row record;
  rewritten_using text;
  rewritten_check text;
  statement text;
  nested_wrapper text := '( SELECT ( SELECT auth.uid() AS uid) AS uid)';
begin
  for policy_row in
    select schemaname, tablename, policyname, qual, with_check
    from pg_policies
    where schemaname = 'public'
      and (
        coalesce(qual, '') like '%( SELECT ( SELECT auth.uid() AS uid) AS uid)%'
        or coalesce(with_check, '') like '%( SELECT ( SELECT auth.uid() AS uid) AS uid)%'
      )
  loop
    rewritten_using := policy_row.qual;
    rewritten_check := policy_row.with_check;

    while rewritten_using is not null and position(nested_wrapper in rewritten_using) > 0 loop
      rewritten_using := replace(rewritten_using, nested_wrapper, '( SELECT auth.uid() AS uid)');
    end loop;
    while rewritten_check is not null and position(nested_wrapper in rewritten_check) > 0 loop
      rewritten_check := replace(rewritten_check, nested_wrapper, '( SELECT auth.uid() AS uid)');
    end loop;

    statement := format(
      'alter policy %I on %I.%I',
      policy_row.policyname,
      policy_row.schemaname,
      policy_row.tablename
    );
    if rewritten_using is not null then
      statement := statement || format(' using (%s)', rewritten_using);
    end if;
    if rewritten_check is not null then
      statement := statement || format(' with check (%s)', rewritten_check);
    end if;
    execute statement;
  end loop;
end;
$$;
