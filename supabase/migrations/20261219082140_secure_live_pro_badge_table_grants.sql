-- Badge assignments are publicly readable, but all writes must pass
-- through the administrator-only security-definer RPC.
begin;
revoke all on table public.badges from public, anon, authenticated;
revoke all on table public.user_badges from public, anon, authenticated;
grant select on table public.badges to anon, authenticated;
grant select on table public.user_badges to anon, authenticated;
commit;
