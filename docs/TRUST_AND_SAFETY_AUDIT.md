# TIKORA Trust & Safety — implementation and evidence register

**Audit date:** 2026-12-31  
**Production project:** TIKORA Supabase project `wqakxkumflxptmhwktoz`  
**Source repository:** `ravaunrichards/Tikora`  
**Merged implementation:** `5716436668dfe2de20348b68ecce62ee62dd96c8`  
**Merged release-fix:** PR #743, commit `52eb7c87f187697554da5869ebcbb175733f3be3`  
**Merged security-hardening:** PR #744, commit `3ed25013d43bb2fd5d5507f2c86878b0d3c39b05`

## Repository authority and reference inventory

The production source of truth is `ravaunrichards/Tikora`. The following Primary-account repositories were inspected at their root trees and README boundaries and explicitly identify themselves as reference-only collections, not production implementations:

- `Tikora-Security-References` — security, privacy, moderation, permissions and abuse-prevention reference material.
- `Tikora-Database-References` — schemas, migrations, SQL, RLS, indexes and data-lifecycle references.
- `Tikora-API-References` — API contracts, SDKs, integrations, endpoints and webhooks.
- `Tikora-Authentication-References` — identity, sessions, sign-in, recovery and access references.
- `Tikora-Infrastructure-References` — infrastructure, CI/CD, build/release and configuration references.

No production changes were made to these reference repositories. Their source attribution and pinned-reference rules remain intact.

## Scope and architecture

Trust & Safety is a platform-wide control framework, not a second moderation database. Integrated TIKORA modules must use the shared TIKORA identity, account lifecycle and permission boundaries while retaining module-specific rules and queues where those rules are materially different. Standalone services must not be granted implicit access to TIKORA private records.

The existing production implementation already includes:

- Account reporting through `tikora_user_reports` and `submit_tikora_user_report`, with self-report prevention, bounded details and a per-reporter daily limit.
- Account blocking through `blocks`, `block_tikora_user` and `unblock_tikora_user`.
- Platform account bans through `account_lifecycle`, `admin_set_account_status` and the service-role-only `set_tikora_account_moderation_status`. Existing deactivation state is preserved when a ban is lifted.
- LIVE chat moderation and room-scoped viewer bans.
- GameWave room reports, chat moderation and member moderation.
- Nightstream-specific reports, age-assurance and owner moderation surfaces.
- Verification and LIVE PRO appeal workflows.
- Payment dispute/refund/chargeback records in `wallet_financial_cases`, provider event evidence in `wallet_payment_events`, reversal records and a separate financial audit ledger.
- Administrator audit events and role/permission-scoped administration.

Do not merge module-specific age gates, reports, or moderation queues if their authorization models differ. Do not bypass existing server-side RPCs with client-side table writes.

## Changes in this branch

- Added `administrator-portal/src/TrustSafetyCentre.tsx`.
- Added an owner-only **Trust & Safety** navigation entry in the shared `UnifiedAdminPortal`.
- The new view reads member reports through the existing `admin_list_reports` RPC and updates report status through `admin_update_report`.
- Account restrictions use the existing `admin_set_account_status` RPC; required reasons are collected and the database's existing safeguards/audit logging remain authoritative.
- Payment-risk cases are displayed read-only from `wallet_financial_cases`. Refund, reversal, settlement and coin-ledger actions remain in Financial Management because the existing financial RPC may perform irreversible ledger effects.
- The UI explicitly avoids treating an automated risk score or a report as proof of fraud. Human review is required before consequential enforcement.

## Production evidence captured

Read-only checks against the connected production Supabase project on 2026-12-31 returned:

| Evidence | Result |
|---|---:|
| Project status | `ACTIVE_HEALTHY` |
| Public tables | 371 |
| Public tables with RLS enabled | 371 |
| Public RLS policies | 467 |
| Migration history rows | 276 |
| Latest migration version | `20261231063756` |
| Deployed Edge Functions | 47 / 47 `ACTIVE` |
| Critical Supabase security findings | 0 |

The production migration history now includes `250_Account_Deletion_Preflight.sql` at version `20261231061645` and `251_Harden_Anon_Security_Definer_Grants.sql` at version `20261231063756`. Older maintenance documents that describe 82 migrations and 17 Edge Functions are historical snapshots and must not be used as the current production inventory.

The post-migration Supabase Security Advisor snapshot reports zero critical findings and these remaining items:

- 107 tables with RLS enabled and no policies (INFO). These are inaccessible to anon/authenticated through PostgREST and appear to be backend/service-role-only tables; confirm intended access before adding policies.
- 1 extension in the `public` schema (`pg_net`) (WARN).
- 8 anon-executable SECURITY DEFINER functions (WARN).
- 284 authenticated-executable SECURITY DEFINER functions (WARN).
- Leaked-password protection disabled (WARN).

Migration 251 is now applied in production. It removes anonymous execution from four LIVE trigger-only functions and the admin-status helper while preserving authenticated/service-role execution. It also filters private and inactive accounts from the public division leaderboard. The remaining eight anon-executable functions are public live/leaderboard/fan-club/gifter-badge read surfaces and still require a privacy review. The 284 authenticated-executable SECURITY DEFINER functions require a function-by-function authorization review; their count alone does not prove exploitability. Supabase documents leaked-password protection as a Pro-plan-and-above feature, configured under Authentication → Sign In / Providers → Email. The connected project metadata does not expose its billing plan or Auth password setting, so eligibility cannot be confirmed and the toggle has not been changed. The owner must confirm the plan and enable it if eligible; on Free, use the strongest available password length/character requirements and record the plan limitation.

High-impact RPC spot checks found the sampled administrator, finance, payout, role-management, promotional-coin, wallet-exchange, gift-sending and POS sale functions bind authorization to the authenticated caller and/or an explicit super-admin, owner, permission-assignment or organization-role check. The wallet exchange and team-gift paths also use idempotency controls. This is a targeted review, not a complete audit of all 284 authenticated-executable SECURITY DEFINER functions; those still require function-by-function review and regression coverage.

No secrets, financial records or user rows were modified. Migrations 250 and 251 were applied through the Supabase management connection; only function definitions and grants changed.

## Administrator deployment topology

The Render static site `tikora-administrator` is live at `https://tikora-administrator.onrender.com` from commit `353f585d1899d005817ee7d900f3e384d995f561`; the public shell responds and retains its secure owner sign-in gate. The authenticated Trust & Safety view has not been tested with an owner session. The Render backend service `tikora-backend-v2-tgs5` is configured on `main` with `autoDeploy=checksPass`, but its deployment attempt `dep-dcqv67g473hc73cbi17g` failed before database writes because Render's direct Supabase database route resolved to IPv6, which this Render network cannot reach. The new migration was applied separately through the Supabase management connection. The approved Edge Function `delete-tikora-account` is active at version 197 with `verify_jwt=true` and includes the preflight call. The Render service does not currently have `SUPABASE_DB_POOLER_URL`; this release-fix branch adds explicit support for the IPv4 Supabase Session Pooler connection string on port 5432. The owner must add that value as a Render secret before the guarded backend release runner can complete future database pushes. No environment-variable values were read or changed.

## Gaps that remain explicit

This branch is an owner-facing operational queue, not proof that every Trust & Safety obligation is complete.

- A single cross-module case record and common case lifecycle have not been implemented. Tikora account reports, GameWave reports, Nightstream reports and verification appeals remain separate data sources.
- The account report form does not by itself provide report controls for every content object (posts, comments, media, messages, LIVE sessions and every standalone module). Each user-facing surface must expose clearly labelled report and block controls appropriate to that surface.
- A universal Terms of Use / Community Guidelines acceptance gate before every UGC creation/upload path has not been verified. No general-purpose legal-policy acceptance table was found in the production public schema search.
- Draft Community Guidelines, Terms of Use framework and Child Safety Standards have been added under `docs/legal/`. They are not public or approved: legal entity/contact placeholders remain, and the designated child-safety contact, counsel-approved CSAM escalation route and operational response evidence have not been verified.
- Automated fraud scoring, device-risk correlation and account-takeover detection have not been established as production features. Provider-supplied financial cases and event records are not a substitute for these controls.
- No final Jamaica legal opinion, OIC registration evidence, approved privacy notice, Data Protection Officer determination or current DPIA was supplied or verified.
- The Trust & Safety UI has passed repository CI and the Administrator static site is deployed. The public shell is reachable, but the authenticated Trust & Safety screen has not been verified with an authorized owner session, and role-by-role end-to-end tests have not been run.

## Account deletion safety finding

The production `delete-tikora-account` Edge Function (version 197, `verify_jwt=true`) requires prior deactivation and username confirmation. It now calls `preflight_tikora_account_deletion` before media cleanup. A read-only production foreign-key audit found 41 `NO ACTION/RESTRICT` references to `auth.users` and 20 to `public.profiles`. The preflight checks these references and returns a generic 409 before media cleanup if retained records exist. Function privileges were verified: `service_role` can execute it; `authenticated` and `anon` cannot. A read-only service-role test with a non-existent UUID returned zero blockers. No real user identifier or user record was used for that test.

Migration `250_Account_Deletion_Preflight.sql` is applied in production at version `20261231061645`, and the Edge Function preflight is deployed. This prevents known restrictive foreign-key references from causing media cleanup to start before the hard delete is rejected. It does not complete account deletion: retained records still require a legally approved retention/anonymization process. A separate storage inventory found nine buckets in production. The function only cleans the `tikora-media` bucket's `posts`, `comments`, `profiles` and `stories` prefixes; deletion/retention mappings for `gamewave-replays`, `lead-broadcast-media`, `nightstream-media`, `short-drama-videos`, `tikora-audio`, `tikora-live-covers`, `tikora-replays` and `tikora-verification-evidence` are not verified. Some buckets may contain shared, creator, evidence or legally retained assets, so they must not be blindly purged. The external account-deletion request URL is also missing.

## Enforcement principles

- Report submission is not proof of wrongdoing.
- A risk signal must not cause an irreversible sanction by itself.
- Use graduated, proportionate enforcement and document reasons.
- Keep appeals separate from original report review and ensure an independent reviewer where feasible.
- Never confiscate purchased coins solely because a risk flag exists.
- Refunds, chargebacks and coin reversals must use the existing idempotent ledger workflow.
- Restrict sensitive evidence to least-privilege roles and retain access audit trails.
- Never put raw card numbers, CVV, provider secrets or Supabase service-role credentials in browser code or reports.

## Release gate

This feature must not be described as fully production-ready until the branch passes TypeScript/build/tests and the deployed owner Admin Centre is verified with an authorized account. Platform-wide Google Play readiness additionally requires the published policy, complete report/block coverage, ongoing moderation operations, child-safety controls and the Play Console declarations described in `PLAY_STORE_AND_JAMAICA_COMPLIANCE.md`.
