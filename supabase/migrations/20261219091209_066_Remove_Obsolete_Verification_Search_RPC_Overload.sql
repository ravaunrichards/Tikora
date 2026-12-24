begin;

-- Remove the obsolete two-argument overload left by an earlier hotfix.
-- VerificationAdmin calls the paginated three-argument RPC defined in
-- 20261219240000_admin_verification_account_directory.sql.
drop function if exists public.admin_search_verification_accounts(integer, text);

-- Keep PostgREST's function catalog aligned with the single supported RPC.
notify pgrst, 'reload schema';

commit;
