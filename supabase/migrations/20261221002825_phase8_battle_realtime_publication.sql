-- Publish battle invitations, scoring, audit events, results and achievements for realtime clients.
do $$
declare v_table text;
begin
  foreach v_table in array array[
    'live_battle_invitations','live_battle_score_events','live_battle_event_log',
    'live_battle_results','live_battle_powerup_uses','live_battle_achievements'
  ] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname='supabase_realtime' and schemaname='public' and tablename=v_table
    ) then
      execute format('alter publication supabase_realtime add table public.%I',v_table);
    end if;
  end loop;
end;
$$;
