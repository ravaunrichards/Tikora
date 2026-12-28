# Nightream release-gate audit — 2026-12-28

**Repository:** `ravaunrichards/Tikora`  
**Branch:** `feature/nightream-adult-platform-foundation`  
**Pull request:** [#665](https://github.com/ravaunrichards/Tikora/pull/665)  
**Audited head before this document:** `150651674c8231be67d60cd3934d540dde1971d6`

## Release decision

**NO-GO for production adult access.** Keep Nightream fail-closed. This audit is a read-only infrastructure verification and does not authorize a production migration, deployment, provider activation, or release.

## Verified repository and CI state

- PR #665 is open, draft, and unmerged.
- The audited commit has three completed successful workflow runs: TIKORA CI, Android and website delivery, and Audio Service Integration.
- Workflow success does not imply that skipped optional phases passed. Production Supabase bundle verification was previously identified as skipped because production credentials were not supplied to CI.
- The Nightream feature route, shared TIKORA session integration, separate Nightream entry screen, responsive stylesheet, and fail-closed Yes/No age gate are present.
- Selecting Yes transitions to an unavailable-verification state; it does not grant access.
- No Nightream-specific SQL migration exists in the audited feature branch.

## Read-only Supabase findings

The existing TIKORA Supabase project was reachable and reported `ACTIVE_HEALTHY`.

- 295 public tables were returned by the project table inventory.
- No Nightream-specific tables were found in that inventory.
- The remote migration history includes 239 entries.
- The canonical repository manifest contains fewer entries than the remote history. The repository's migration bridge includes history-only sentinels for these remote-applied migrations whose original SQL is not present in the branch:
  - `20261227104549` — `206_wipay_wallet_card_checkout`
  - `20261228104653` — `lead_broadcast_core`
- These sentinels preserve migration-history alignment only. They are not the original SQL and must not be treated as a clean-bootstrap source.
- No production migration was applied during this audit.

## Existing project-wide security advisories

The Supabase security check completed and returned warnings:

| Finding | Affected objects |
|---|---:|
| SECURITY DEFINER functions executable by anon | 13 |
| SECURITY DEFINER functions executable by authenticated | 234 |
| Leaked-password protection disabled | 1 |
| Extension installed in public schema | 1 |

These findings predate Nightream in the audited state. They were not changed because broad permission changes without per-function authorization review could disrupt existing TIKORA features. They require a separate, scoped security remediation review.

## Required release gates

1. Restore or formally reconcile the missing original migration SQL and prove a clean bootstrap before adding production migrations.
2. Select and contract a trusted age-assurance provider; implement server-side callbacks, verification status, expiry, retry, rejection, and regional policy enforcement.
3. Implement Nightream-specific tables, least-privilege RLS, private media storage, signed delivery, retention, and deletion/takedown handling.
4. Implement performer and guest identity checks, specific documented consent, rights records, withdrawal, and incident/takedown workflows.
5. Implement Nightream-specific LiveKit token authorization and room/participant policy using the existing TIKORA LiveKit project and server-side credentials.
6. Implement moderation queues, reporting, appeals, emergency live intervention, evidence handling, and audited administrator roles.
7. Obtain written payment-provider approval for the exact adult business model before enabling subscriptions, gifts, tips, or payouts.
8. Complete jurisdiction-specific legal review and country capability flags. Do not enable in-person sexual-service or escort-booking features in Jamaica without written advice from Jamaican counsel.
9. Run end-to-end, security, privacy, data-integrity, and operational tests against approved provider sandboxes and then production-like environments.

## Change control

- Preserve the existing TIKORA Supabase project, Auth, LiveKit project, payment configuration, and all working services.
- Do not create duplicate infrastructure or a second login system.
- Do not deploy Nightream adult access, apply unverified production migrations, or route adult transactions through payment providers without written approval.
- Keep the adult feature inaccessible until every applicable release gate is verified.
