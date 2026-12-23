# Universal Social Network — Phase 1 Inspection & Audit

**Audit date:** 2026-12-23  
**Repository:** `ravaunrichards/Tikora`  
**Initial baseline commit:** `08e3516df6f0c5645fd93a66b6dc4e573f25c221`  
**Latest follow-up refresh:** `main` / `d5082e77fed62cfaae8f8be9bfd8972d6e20622b` (2026-12-23)  
**Production Supabase project:** `wqakxkumflxptmhwktoz`

## Scope and safety boundary

Phase 1 establishes a verified baseline before feature expansion. Inspected the repository tree, package scripts, feature inventory, permanent reference manifest, live Supabase project, migrations, tables/RLS, Edge Functions, advisor findings, Render project/services, environment-variable names, selected deploy histories, open PRs and latest main CI.

This was an inspection-only phase. No production secrets or environment values were read or changed. No production migration was pushed, no Edge Function was redeployed, no Render environment was changed and no PR was merged.

## Repository baseline

- Latest main tree: 800 entries / 634 tracked files.
- 131 checked-in SQL migrations.
- 25 Edge Function source entrypoints.
- 78 Markdown documents.
- Stack: React 19.3, TypeScript, Vite 8.4, Supabase/Postgres, LiveKit and Capacitor Android delivery.
- Latest main CI and Android/website delivery both passed for commit `08e3516df6f0c5645fd93a66b6dc4e573f25c221`. This does not prove third-party provider health or every end-to-end user journey.
- Current reference manifest identifies 11 permanent reference repositories and totals 1,628 indexed entries (1,495 images, 23 documents, 110 source entries). Preserve original repositories, paths, provenance and licensing records; reconcile against any newer archive indexes before bulk imports.

## Existing product surface

The repository documents substantial existing functionality: feed/posts, creator profiles and follows, stories, likes/comments/reposts/bookmarks/sharing, inbox/direct messaging, notifications, participant-scoped one-to-one calls, LIVE rooms/viewers/chat, Co-Host, separate Multi-Guest, battles, gift goals, rankings, wallet/gift catalogue/top-ups, promotional coins, Fan Clubs, verification/moderation/account lifecycle, Screen Time, QR profiles, offline videos, Creator Studio, audio library, LIVE recording controls, MeetWave, Business Center/Suite and a Promote planner.

Known implementation boundaries: Promote is a local planner, not live ad delivery; creator cash conversion/revenue share/payouts are not enabled; Fan Club perks are not recurring billing; full Creator Studio camera effects and soundtrack mixing/export are incomplete; push delivery, activity status and recommendation personalization remain incomplete/provider-dependent; LIVE recording needs validated Egress and storage. Code presence is not proof of production operation.

## Live Supabase baseline

| Inventory | Live result |
|---|---:|
| Project status | ACTIVE_HEALTHY |
| PostgreSQL | 17.12 |
| Public tables | 153 |
| Public tables with RLS | 153 / 153 |
| Migration-history entries | 135 |
| Deployed Edge Functions | 24 |
| Edge Functions ACTIVE | 24 / 24 |
| Critical advisor findings | 0 |

### Migration and source divergence — P0 release blocker

The latest main repository contains 131 SQL migration files; production records 135 migration-history entries. A corrected filename-to-history comparison (strip the 14-digit repository timestamp prefix; preserve the migration name itself) gives:

- 126 logical migration names present in both places.
- 26 of those 126 names have different version identifiers between the file name and production history.
- 5 repository-only migration names: `meetwave_core`, `enterprise_autonomous_diagnostics`, `restrict_repair_audit_event_mutations`, `live_room_host_heartbeat_rpc`, and `filter_private_accounts_from_league_division_rankings`.
- 9 production-only migration names, including the RLS performance/profile-admin probe migrations and MeetWave schema consolidation/permission migrations.

The totals reconcile exactly: 100 matching name+version pairs + 26 same-name/different-version pairs + 5 repository-only files = 131 repository files; 100 + 26 + 9 = 135 production entries. This comparison is identity metadata only; it does **not** prove that any two differently versioned SQL files are equivalent or that a production-only migration is safely represented by a repository file.

A detailed, read-only reconciliation matrix is recorded in `docs/PRODUCTION_MIGRATION_RECONCILIATION.md`. The newly merged League privacy migration is one of the five repository-only files and is **not applied to production**. The other four repository-only migrations also require provenance and schema-state reconciliation before any production DDL. Do not run `supabase db push`, reset production, delete migration history, stamp versions or blindly reapply SQL.

The live project now reports 25 deployed Edge Functions, all 25 ACTIVE; the latest main source tree also contains 25 Edge Function entrypoints, and the slug inventories match exactly. This resolves the earlier source/deployment count discrepancy, including `cleanup-stale-meetwave-rooms`, which was restored to version control and added to deployment/CI manifests.

### Supabase advisor findings

A focused read-only review of the seven `anon`-executable SECURITY DEFINER functions found the division-specific League leaderboard `get_tikora_weekly_league_rankings_by_division(text, integer)` returned profile identifiers, names, usernames and avatar URLs without the active-account and private-profile predicates used by adjacent discovery RPCs. This was a confirmed privacy-filter inconsistency; no unauthorized access incident was established. PR remediation now adds `public.is_tikora_account_active` and the `profile_private` filter to the division membership set, while preserving the existing anon/authenticated public leaderboard grants. The new migration is covered by a CI contract check. **Production application remains deferred** until the production/repository migration lineage is reconciled safely.

- 7 SECURITY DEFINER functions executable by `anon`.
- 105 SECURITY DEFINER functions executable by `authenticated`.
- Leaked-password protection disabled.
- `pg_net` installed in exposed `public` schema.
- 33 RLS-enabled tables with no policies.
- 28 unindexed foreign-key findings.
- 150 unused-index notices.

No critical findings were returned. These warnings are not blanket instructions to revoke all functions, add broad client policies or drop indexes. Review each function's grants, authorization checks and search_path; verify service-only table access; confirm Auth policy before enabling leaked-password protection; assess extension dependencies; use workload evidence before index changes.

## Render baseline

One Tikora Render project contains 19 services:

`tikora-main`, `tikora-web-v2-preview`, `tikora-fullstack-v2-tgs5`, `tikora-backend-v2-tgs5`, `tikora-frontend-v2-tgs5`, `tikora-environment-test-centre`, `tikora-systemcare`, `tikora-livekit-test-console`, `meetwave-web`, `tikora-identity-v2-qec5`, `tikora-social-v2-qec5`, `tikora-live-v2-qec5`, `tikora-messaging-v2-qec5`, `tikora-notifications-v2-qec5`, `tikora-media-v2-qec5`, `tikora-commerce-v2-qec5`, `tikora-moderation-v2-qec5`, `tikora-api-gateway-v2-qec5`, `tikora-admin-v2-qec5`.

Environment inspection returned key names only, never values. Services are spread across `main` and multiple feature branches, creating version/deployment drift risk. A service existing or a key name being present does not prove valid credentials or healthy connectivity.

At audit time, `tikora-main`'s latest observed live deployment was commit `3af69c0460d76630d99637374fb2f1e083ea68dd`, while main had advanced to `08e3516df6f0c5645fd93a66b6dc4e573f25c221`; verify deployment synchronization before release. Environment Test Centre, LiveKit Test Console, SystemCare and MeetWave each had a recent deployment reporting `live`. A previous main deployment failed to build, followed by a later live deployment.

### P0 environment-variable risk

The Environment Test Centre static-site key-name inventory includes `VITE_SUPABASE_SECRET_API_KEY` and `VITE_SUPABASE_SERVICE_API_KEY`. Vite-prefixed variables are eligible for browser-build exposure. Actual values were not read, so exposure is not confirmed, but this is a high-priority risk. Remove privileged credentials from every `VITE_*` variable; keep service-role, secret API, LiveKit API secret, PayPal client secret and management tokens server-side only. Inspect the built bundle after correction.

Many Render services also carry duplicated Supabase, PayPal, LiveKit and cross-service variable names. Define a service-specific allowlist, distinguish public publishable keys from server-only secrets, inspect linked environment groups and test connectivity without exposing values. Merge environment updates; never replace an entire service environment blindly.

## Dependency security findings

The locked development toolchain has five npm high-severity vulnerability instances attributable to one affected transitive package family: `plist@3.1.1`, reached through `@capacitor/cli@9.2.0` → `native-run@2.1.0` and `xcode@4.0.0` → `simple-plist@1.3.1`. Lockfile metadata marks this chain as development-only; it is not part of the production dependency install. The advisory is GHSA-rwwr-mcmf-whxp / CVE-2026-124078, affecting `plist` before 5.0.1 and fixed in 5.0.1 or later. The current upstream `simple-plist` stable release still depends on the 3.x range, so forcing `plist@5` through an override risks breaking Capacitor/iOS tooling. Do not use `npm audit fix --force` (the current resolver suggested replacing Capacitor CLI with a breaking, unrelated version).

The Dependency Freshness workflow has been corrected to temporarily remove the repository's `.npmrc include=dev` only while it installs and audits the production dependency tree, then restore the full locked toolchain for reporting. The production-only audit passed at commit `c8370ffd9d67bb7cfe9b09b94f8fdc517a25c289`. The dev-toolchain plist advisory remains open for a compatibility-tested upstream fix or a verified safe override; Android build and production runtime dependency integrity must be rechecked before merging any dependency change.

## Provider readiness not yet proven

Require protected, authenticated end-to-end tests for:
- LiveKit URL/key/secret consistency, token issuance, host publishing, viewer subscription, reconnect, Co-Host/Multi-Guest, participant removal, calls and Egress.
- PayPal Sandbox/Live OAuth, webhook signature verification, create/capture, refunds/reversals and wallet ledger reconciliation.
- Supabase Auth/session refresh, RLS, storage authorization, Realtime and deployed-function/source parity.
- Render health paths, branch alignment, linked groups and service-to-service connectivity.
- Push provider setup and real-device delivery.
- Android is represented in CI; iOS build/signing/App Store delivery and broad device/browser compatibility were not proven in this audit.

## Open PRs and CI

Follow-up engineering merged PRs #455 (System Recovery CI repair), #461 (MeetWave cleanup source restore), #462 (independent Render/Supabase deployment reporting), #465 (SystemCare standalone dashboard source), and #464 (League division privacy filter). The stale PR #450 was closed as superseded; its session-refresh logic was already present in main. The current follow-up work is PR #467 (Discovery feed pagination), which remains under CI validation and is not merged at the time of this refresh. Main CI/Android workflows are run against each merged commit; the current main head is `d5082e77fed62cfaae8f8be9bfd8972d6e20622b`.

## Prioritized findings

| Priority | Finding | Next action |
|---|---|---|
| P0 | 131 repository migration files vs 135 production history entries; 26 version drifts, 5 repo-only and 9 live-only names | Reconcile exact SQL provenance and schema state before production DDL |
| P0 | Privileged `VITE_*` names on static-site service | Verify safely, remove privileged Vite variables, inspect bundle |
| P0 | LiveKit and PayPal health unproven | Run protected provider and end-to-end tests |
| P1 | Edge Function source/deploy parity | Recheck every future deployment; latest source and live slug inventories now match 25/25 |
| P1 | 19 services on multiple branches | Define canonical topology and branch/environment map |
| P1 | SECURITY DEFINER/Auth warnings | Review grants, checks, search_path and leaked-password setting |
| P1 | Public SECURITY DEFINER League division leaderboard omits private-profile and active-account filters | Review and correct the RPC before treating division rankings as privacy-safe |
| P1 | RLS/no-policy warnings | Confirm intended service-only grants; do not add broad policies |
| P1 | Main deployment may lag main branch | Reconcile current production deployment |
| P2 | FK/index advisor findings | Change only after query-plan/workload review |
| P2 | Ads, payouts, recurring subscriptions, push, recommendations, media processing gaps | Implement in dedicated phases with provider/legal checks |
| P2 | iOS and device/browser acceptance not evidenced | Establish iOS signing/build and cross-device tests |

## Phase 1 completion checklist

- [x] Identify primary repository and main commit.
- [x] Inspect repository structure, stack, package scripts and feature inventory.
- [x] Identify permanent reference repositories and manifest inventory.
- [x] Inspect live Supabase status, migrations, tables/RLS, Edge Functions and advisor findings.
- [x] Inventory all Render services and environment-variable names without exposing values.
- [x] Inspect selected deployments, open PRs and main CI/Android delivery.
- [x] Record implemented functionality, known limits, provider dependencies and prioritized blockers.
- [ ] Resolve migration/source divergence and Edge Function parity — deferred to controlled engineering phase; no production mutation in Phase 1.
- [ ] Prove provider credentials and authenticated user journeys — requires protected provider probes and test accounts; not claimed complete.

**Outcome:** Phase 1 inspection and baseline audit are complete. This audit does not certify TIKORA as production-ready. P0/P1 findings are release gates for the relevant later phases. Preserve working features and do not mutate production schema or credentials until each remediation has a reviewed plan and test evidence.
