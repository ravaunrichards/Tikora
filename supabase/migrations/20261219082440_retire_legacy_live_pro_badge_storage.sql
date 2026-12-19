-- Retire the temporary LIVE PRO storage/RPC introduced before the canonical
-- badge catalogue integration. All UI and public profile reads now use user_badges.
begin;
drop function if exists public.admin_set_live_pro(uuid, boolean);
drop table if exists public.live_pro_accounts;
commit;
