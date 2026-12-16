-- Cache auth.uid() once per statement in public RLS policies.
-- This preserves every policy predicate while avoiding per-row auth function evaluation.
do $$
declare
  policy_row record;
  rewritten_using text;
  rewritten_check text;
  statement text;
begin
  for policy_row in
    select schemaname, tablename, policyname, qual, with_check
    from pg_policies
    where schemaname = 'public'
      and (
        coalesce(qual, '') like '%auth.uid()%'
        or coalesce(with_check, '') like '%auth.uid()%'
      )
  loop
    rewritten_using := case
      when policy_row.qual is null then null
      else replace(policy_row.qual, 'auth.uid()', '(select auth.uid())')
    end;
    rewritten_check := case
      when policy_row.with_check is null then null
      else replace(policy_row.with_check, 'auth.uid()', '(select auth.uid())')
    end;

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
