-- pg_net HTTP helpers are privileged infrastructure used by pg_cron.
-- Prevent public/anonymous/authenticated clients from using them as an SSRF surface.
REVOKE USAGE ON SCHEMA net FROM PUBLIC, anon, authenticated;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA net FROM PUBLIC, anon, authenticated;
REVOKE ALL ON ALL TABLES IN SCHEMA net FROM PUBLIC, anon, authenticated;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA net FROM PUBLIC, anon, authenticated;
