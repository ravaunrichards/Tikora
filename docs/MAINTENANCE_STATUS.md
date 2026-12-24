# Tikora maintenance and freshness audit

## Migration status update — 2026-12-24

The older migration counts and mismatch notes below are a historical snapshot and are superseded by this verification. The connected production project currently records 182 applied migration versions; all 182 versions match the repository manifest exactly. Migration files now use Supabase-native `YYYYMMDDHHMMSS_NNN_Descriptive_Title.sql` names while retaining the continuous sequence labels `001`–`182`. This filename compatibility update does not change SQL bodies, applied version IDs, or production migration history.

**Audit date:** 2026-12-20  
**Repository:** `ravaunrichards/Tikora`  
**Default branch inspected:** `main`  
**Production Supabase project:** `wqakxkumflxptmhwktoz`

This is a point-in-time audit. Re-run the checks before a production release; provider state, package releases, CI runs and database findings can change.

## Repository and CI maintenance changes in this branch

- Updated verified patch releases: `@supabase/supabase-js` 2.120.0 → 2.120.1; React and React DOM 19.3.0 → 19.3.1; `@types/react` 19.3.3 → 19.3.4; Vite 8.4.2 → 8.4.4. Updated Supabase imports in all 17 Edge Function sources to 2.120.1 and LiveKit server SDK imports to 2.21.0 where used. Synced the environment-specific PayPal configuration and `PAYPAL_SANDBOX_*` / `PAYPAL_LIVE_*` secret names; PR #232 subsequently corrected omitted-environment checkout defaults to LIVE. The corresponding production Edge Functions were not redeployed.
- Kept major-version-sensitive TypeScript, Capacitor, LiveKit and Supabase CLI versions pinned pending compatibility testing. TypeScript 7 is a major-version change and should be assessed separately rather than silently introduced.
- Updated GitHub Actions to current Node 24-compatible major releases: checkout v7, setup-node v7, setup-java v6, Gradle setup v6, upload-artifact v7 and softprops/action-gh-release v3.
- Added weekly Dependabot checks for npm dependencies and GitHub Actions.
- A committed npm lockfile v3 now records 197 package entries and matches the exact direct dependencies and devDependencies in `package.json`. CI and Android delivery now use `npm ci` for deterministic dependency installation.

## Connected production inventory

The connected Supabase project reports `ACTIVE_HEALTHY`.

| Inventory | Result |
|---|---:|
| Repository timestamped migration files | 84 |
| Supabase migration history entries | 82 |
| Repository public tables with RLS enabled | 75 of 75 |
| Deployed Edge Functions | 17 of 17 ACTIVE |\n| Gift catalogue rows | 1,699 |\n| Active USD top-up packages | 7 |\n| Custom coin purchase range | 100–100,000 coins |\n| Top-up order records | 8 |\n| Active cron jobs | 2 (stories every 15 minutes; stale LIVE rooms every minute) |\n| Private storage buckets | `tikora-media` 25 MB; `tikora-replays` 50 MB |

### Migration-history reconciliation — two repository migrations remain pending

The reconciliation branch now matches the production migration history for all 82 versions already recorded by Supabase. Six repository migration files were renamed to the exact version/name pairs already present in production, and the production-only `harden_security_definer_search_paths` migration was restored to the repository so a fresh local replay follows the deployed schema history.

Two repository migrations remain intentionally unapplied in production:

- `20261219150000_044_seed_tiktok_style_coin_packages`
- `20261220081500_tikora_cleanup_private_header` — reconciles the scheduled cleanup job's private header with the Edge Function. Production was manually corrected and the active cron job now uses this header; this migration records the same configuration for repeatable fresh installs and future migration-managed environments.

The repository contains 84 timestamped migration files while production records 82 applied migrations. Two repository migrations remain pending in production: the conflict-safe seven-package coin seed and the LIVE cleanup private-header follow-up. Do not infer that either migration has run in production. The cleanup scheduler is already configured manually with the private header; retain the follow-up migration for reproducible future installs. Review existing package rows/settings, displayed pricing and regional/store policies before deliberately applying the coin seed through the normal release process.

The reconciliation was validated by replaying all repository migrations against a disposable local Supabase stack. That proves the repository migration sequence can be replayed locally; it does not authorize a hosted migration or prove that the remaining seed migration should be applied immediately.

Do not run `supabase db push`, reset the hosted database, delete migration records, or blindly reapply equivalent SQL to production. Keep both pending migrations visible in release notes until each is deliberately reviewed and sequenced.
## Edge Function authentication configuration

All 17 deployed Edge Functions report `ACTIVE`. The deployed `verify_jwt` settings were checked against `supabase/config.toml`; all 17 match. `livekit-token` and `manage-live-participant` intentionally use `verify_jwt=false` at the gateway because each handler validates the caller's Supabase session with `auth.getUser()` before issuing a token or performing participant management. Do not change these flags without preserving and testing the handler-level authentication boundary.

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

A direct privilege audit of all 12 RLS-enabled/no-policy tables confirmed that `anon` and `authenticated` have no direct SELECT/INSERT/UPDATE grants on any of them, while `service_role` has SELECT/INSERT/UPDATE/DELETE access. This is consistent with their current service-role-only design; do not add client policies merely to clear the advisor warning.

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

This audit did not perform authenticated end-to-end transactions against LiveKit, PayPal, Render, Google Play or the Android signing service. A protected provider-health probe was performed without exposing secret values. It reports LiveKit credentials are present but the connection is rejected as an invalid API key or a mismatch among the API key, secret and server URL. PayPal Sandbox OAuth/webhook configuration and PayPal Live OAuth/webhook configuration are both reported as not configured. The database has seven active USD coin packages and custom purchases enabled from 100 to 100,000 coins; those records do not prove checkout connectivity. No provider secrets were changed and no production Edge Function was redeployed. Resolve the LiveKit credentials and configure PayPal credentials/webhooks through their provider dashboards before enabling real transactions or LIVE features.

No production migration, Edge Function deployment, provider secret change, Android release signing change, or production deploy was performed as part of this audit branch.

## Required next steps before declaring everything current

1. Review the pending coin-package seed migration and verify existing production package rows/settings before any hosted migration; the cleanup private-header follow-up is already reflected in the manually configured production scheduler.
2. Keep the LiveKit Edge Function authentication boundary aligned: gateway JWT verification is intentionally disabled while handler-level `auth.getUser()` validation remains mandatory.
3. Commit the generated `package-lock.json`, then change CI and Android dependency installation from `npm install` to `npm ci`.
4. Run CI and Android workflows on the completed PR; inspect all failures and warnings.
5. Review Supabase security advisor findings one by one and apply only narrowly scoped, tested fixes.
6. Verify LiveKit, PayPal, Render and Android release delivery using real provider/admin checks.
