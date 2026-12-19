-- Publish Co-Host invitation changes so invited creators receive realtime inbox updates.
-- The invitation table remains protected by its existing row-level security policies.

do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'live_invitations'
  ) then
    alter publication supabase_realtime add table public.live_invitations;
  end if;
end;
$$;
