# Tikora maintenance and freshness audit

**Audit date:** 2026-12-20  
**Repository:** `ravaunrichards/Tikora`  
**Default branch inspected:** `main`  
**Production Supabase project:** `wqakxkumflxptmhwktoz`

This is a point-in-time audit. Re-run the checks before a production release; provider state, package releases, CI runs and database findings can change.

## Repository and CI maintenance changes in this branch

- Updated verified patch releases: `@supabase/supabase-js` 2.120.0 → 2.120.1; React and React DOM 19.3.0 → 19.3.1; `@types/react` 19.3.3 → 19.3.4; Vite 8.4.2 → 8.4.4. Updated Supabase imports in all 17 Edge Function sources to 2.120.1 and LiveKit server SDK imports to 2.21.0 where used. Synced the latest PayPal sandbox-first defaults, separate sandbox/live provider-health checks and `PAYPAL_SANDBOX_*` / `PAYPAL_LIVE_*` secret names from the concurrent main-branch update; the corresponding production functions were not redeployed.
- Kept major-version-sensitive TypeScript, Capacitor, LiveKit and Supabase CLI versions pinned pending compatibility testing. TypeScript 7 is a major-version change and should be assessed separately rather than silently introduced.
- Updated GitHub Actions to current Node 24-compatible major releases: checkout v7, setup-node v7, setup-java v6, Gradle setup v6, upload-artifact v7 and softprops/action-gh-release v3.
- Added weekly Dependabot checks for npm dependencies and GitHub Actions.
- A committed npm lockfile v3 now records 197 package entries and matches the exact direct dependencies and devDependencies in `package.json`. CI and Android delivery now use `npm ci` for deterministic dependency installation.

## Connected production inventory

The connected Supabase project reports `ACTIVE_HEALTHY`.

| Inventory | Result |
|---|---:|
| Repository timestamped migration files | 82 |
| Supabase migration history entries | 82 |
| Repository public tables with RLS enabled | 75 of 75 |
| Deployed Edge Functions | 17 of 17 ACTIVE |\n| Gift catalogue rows | 1,699 |\n| Active USD top-up packages | 7 |\n| Custom coin purchase range | 100–100,000 coins |\n| Top-up order records | 8 |\n| Active cron jobs | 2 (stories every 15 minutes; stale LIVE rooms every minute) |\n| Private storage buckets | `tikora-media` 25 MB; `tikora-replays` 50 MB |

### Migration-history drift — release blocker

A comparison of repository filenames with the connected project's migration history found seven version/name pairs in the repository that are not present in Supabase, and seven applied version/name pairs in Supabase that are not present in the repository.

Repository-only entries:

- `20261219150000_044_seed_tiktok_style_coin_packages`
- `20261219160000_comment_likes_realtime`
- `20261219161000_restrict_anonymous_account_status_rpc`
- `20261219230000_consolidate_live_room_select_policies`
- `20261219230100_index_wallet_sandbox_transactions_user_id`
- `20261220000100_harden_public_function_default_privileges`
- `20261220000300_respect_private_profiles_in_discovery`

Supabase-only entries:

- `20261219223639_comment_likes_realtime`
- `20261219224159_restrict_anonymous_account_status_rpc`
- `20261219225029_consolidate_live_room_select_policies`
- `20261219230122_index_wallet_sandbox_transactions_user_id`
- `20261219231301_harden_public_function_default_privileges`
- `20261219232312_respect_private_profiles_in_discovery`
- `20261219233326_harden_security_definer_search_paths`

Do not run `supabase db push`, reset the hosted database, delete migration records, or blindly reapply equivalent SQL to production. Review the exact SQL and deployment history, identify whether these are renamed/re-timestamped migrations or genuinely unapplied changes, then prepare a reviewed migration-history reconciliation plan. CI's disposable local migration replay does not prove hosted history parity.

## Edge Function configuration drift

All 17 deployed Edge Functions report `ACTIVE`. However, the connected deployment reports `verify_jwt=false` for `livekit-token` and `manage-live-participant`, while `supabase/config.toml` declares `verify_jwt=true` for both.

Review the function handlers and intended authorization model before changing either setting or redeploying. Do not simply make the deployed flags match the file without proving that request authentication remains enforced.

## Current Supabase advisor findings

The connected project's current advisor response reports:

- 6 anonymously executable SECURITY DEFINER functions.
- 70 authenticated-executable SECURITY DEFINER functions.
- Leaked-password protection disabled.
- 12 RLS-enabled tables with no policies.
- `pg_net` installed in the `public` schema.
- 77 unused-index notices.

The 12 RLS-enabled/no-policy tables are:

- `company_departments`
- `company_employee_assignments`
- `company_job_titles`
- `gift_combo_sessions`
- `gifter_badge_admin_overrides`
- `live_goal_viewer_progress`
- `live_ranking_age_verification`
- `live_room_viewer_activity`
- `live_room_viewer_engagement_windows`
- `tikora_admin_audit_log`
- `wallet_sandbox_balances`
- `wallet_sandbox_transactions`

These are advisor findings, not automatic instructions to revoke grants, add permissive policies, or drop indexes. Review each function's authorization checks and grants, confirm each table's intended service-only access, enable leaked-password protection after confirming the desired Auth policy, and assess moving `pg_net` only after checking extension dependencies. Do not drop unused indexes without representative production workload evidence.

## Render static-site deployment

The connected Render workspace has one Tikora static site:

- Service: `tikora`
- Public URL: `https://tikora-88n5.onrender.com`
- Branch: `main`
- Auto-deploy: enabled on commit
- Build command: `npm ci && npm run build`
- Publish directory: `dist`
- Latest confirmed live deploy at audit time: commit `960922af`, completed 2026-12-20 00:54 UTC.

The current GitHub main branch at audit time is commit `536da776`, but Render's event/deploy history showed no deploy after the 00:54 build. The current main branch did not yet contain `package-lock.json`, although Render's build command requires `npm ci`. This PR adds the lockfile; after it is merged, confirm the Render auto-deploy builds the new main commit successfully. Do not manually trigger a deployment from the pre-lockfile main branch. Render environment-variable names were inspected without exposing values; no variables were changed or removed because several legacy-looking names may still be referenced by deployment code.

## Scheduler, Vault and storage inventory\n\nThe connected database currently has two active `pg_cron` jobs: `tikora-cleanup-expired-stories` every 15 minutes and `tikora-cleanup-stale-live-rooms` every minute. Vault contains the app URL, both cleanup bearer-token/hash pairs, and the Supabase publishable key; only secret names were queried, never values. Storage has two private buckets: `tikora-media` (25 MB per file) and `tikora-replays` (50 MB per file).\n\n## External services and deployment boundaries

This audit did not perform authenticated end-to-end transactions against LiveKit, PayPal, Render, Google Play or the Android signing service. The protected provider-health endpoint was not invoked; the database currently has seven active USD coin packages and custom purchases enabled from 100 to 100,000 coins, but that does not prove PayPal checkout connectivity. An ACTIVE Edge Function and a successful build do not prove the provider credentials, webhook registrations, merchant account, deployment target or signed release are operational. Verify each provider through its dedicated health/admin controls before enabling real transactions or LIVE features.

No production migration, Edge Function deployment, provider secret change, Android release signing change, or production deploy was performed as part of this audit branch.

## Required next steps before declaring everything current

1. Complete and review migration-history reconciliation without destructive production operations.
2. Reconcile the two LiveKit Edge Function JWT-verification discrepancies.
3. Commit the generated `package-lock.json`, then change CI and Android dependency installation from `npm install` to `npm ci`.
4. Run CI and Android workflows on the completed PR; inspect all failures and warnings.
5. Review Supabase security advisor findings one by one and apply only narrowly scoped, tested fixes.
6. Verify LiveKit, PayPal, Render and Android release delivery using real provider/admin checks.
