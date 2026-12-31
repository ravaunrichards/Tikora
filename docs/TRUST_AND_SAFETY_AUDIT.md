# TIKORA Trust & Safety — implementation and evidence register

**Audit date:** 2026-12-31  
**Production project:** TIKORA Supabase project `wqakxkumflxptmhwktoz`  
**Source repository:** `ravaunrichards/Tikora`  
**Working branch:** `feat/trust-safety-centre`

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
| Migration history rows | 274 |
| Latest migration version | `20261229230020` |
| Deployed Edge Functions | 47 / 47 `ACTIVE` |
| Critical Supabase security findings | 0 |

The production migration history currently ends at `249_Nightstream_Creator_Follows`. Older maintenance documents that describe 82 migrations and 17 Edge Functions are historical snapshots and must not be used as the current production inventory.

The security advisor still returns four warning categories:

1. 13 anonymous-executable SECURITY DEFINER functions.
2. 284 authenticated-executable SECURITY DEFINER functions.
3. Leaked-password protection disabled.
4. `pg_net` installed in the `public` schema.

These are not automatically equivalent to exploitable vulnerabilities. Review function-by-function authorization and grants before changing them. The Supabase project control available in this session does not expose the Auth password-protection setting, so it has not been changed. No production migrations, secrets, financial records or user data were modified during this audit.

## Administrator deployment topology

The Render service `tikora-administrator` is an active static site at `https://tikora-administrator.onrender.com`, connected to `ravaunrichards/Tikora`, with root directory `administrator-portal`, branch `main`, and automatic deploys on commits. Its current live deployment is commit `6d62cf3471da9a1a419e2c4307ebc1f9feb71d59`. The feature branch is not deployed; merging the reviewed PR is required to trigger this service's configured production deployment. No Render environment-variable values were read or changed. The `tikora-backend-v2-tgs5` Render service is also connected to this repository on `main`, root directory `infrastructure/rebuild-v2`, with `autoDeploy=checksPass`. Its existing `postinstall` release runner materializes the verified migration manifest, performs a remote dry-run, applies only missing migrations, verifies history, and deploys only functions listed in `supabase/functions/deploy-manifest.json`. The service has the required `SUPABASE_ACCESS_TOKEN` and Supabase key names configured; values were not read. The updated `delete-tikora-account` function is already in that approved deploy manifest, so the merged migration and function update will use the existing guarded release path after main CI succeeds.

## Gaps that remain explicit

This branch is an owner-facing operational queue, not proof that every Trust & Safety obligation is complete.

- A single cross-module case record and common case lifecycle have not been implemented. Tikora account reports, GameWave reports, Nightstream reports and verification appeals remain separate data sources.
- The account report form does not by itself provide report controls for every content object (posts, comments, media, messages, LIVE sessions and every standalone module). Each user-facing surface must expose clearly labelled report and block controls appropriate to that surface.
- A universal Terms of Use / Community Guidelines acceptance gate before every UGC creation/upload path has not been verified. No general-purpose legal-policy acceptance table was found in the production public schema search.
- Draft Community Guidelines, Terms of Use framework and Child Safety Standards have been added under `docs/legal/`. They are not public or approved: legal entity/contact placeholders remain, and the designated child-safety contact, counsel-approved CSAM escalation route and operational response evidence have not been verified.
- Automated fraud scoring, device-risk correlation and account-takeover detection have not been established as production features. Provider-supplied financial cases and event records are not a substitute for these controls.
- No final Jamaica legal opinion, OIC registration evidence, approved privacy notice, Data Protection Officer determination or current DPIA was supplied or verified.
- The Trust & Safety UI has not yet passed repository CI, a production browser session, or role-by-role end-to-end tests. It is not deployed.

## Account deletion safety finding

The current production `delete-tikora-account` Edge Function requires prior deactivation and username confirmation. It removes media from four storage prefixes before calling Auth user deletion. A read-only production foreign-key audit found 41 `NO ACTION/RESTRICT` references to `auth.users` and 20 to `public.profiles`. These references are important for financial, business, moderation and audit history and may prevent a hard delete. In the current deployed function, such a failure can occur after media cleanup has already begun.

This branch adds migration `250_Account_Deletion_Preflight.sql` and updates the Edge Function to check for existing restrictive references before deleting media. The new RPC is read-only and executable only by `service_role`; it returns a generic 409 response before any media or account data is removed when retained references exist. This is a safety improvement, not a complete account-deletion solution: retained records still require a legally approved retention/anonymization process, and the migration/Edge Function change has not yet been deployed or verified against production. A separate storage inventory found nine buckets in production. The current function only cleans the `tikora-media` bucket's `posts`, `comments`, `profiles` and `stories` prefixes; deletion/retention mappings for `gamewave-replays`, `lead-broadcast-media`, `nightstream-media`, `short-drama-videos`, `tikora-audio`, `tikora-live-covers`, `tikora-replays` and `tikora-verification-evidence` are not verified. Some buckets may contain shared, creator, evidence or legally retained assets, so they must not be blindly purged.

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
