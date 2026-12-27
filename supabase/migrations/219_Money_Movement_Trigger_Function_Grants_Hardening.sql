-- Internal trigger functions are not callable through the Supabase RPC surface.
-- PostgreSQL invokes trigger functions through their trigger bindings; client roles
-- do not need direct EXECUTE privilege to mutate ledger or journal records.
begin;

revoke all on function public.money_movement_reject_journal_mutation()
  from public, anon, authenticated;
revoke all on function public.money_movement_reject_ledger_mutation()
  from public, anon, authenticated;
revoke all on function public.money_movement_assert_journal_balanced()
  from public, anon, authenticated;

commit;
