# TIKORA Phase 10 — Additional Platform Systems

Status: implementation foundation / architecture gate  
Target: `main` via reviewed pull request  
Scope: the 12 defined systems below. The Rangers programme is intentionally gated pending an approved programme definition.

## Delivery principles

1. Extend the existing TIKORA application, Supabase schema, wallet ledger, social graph, LIVE/battle services, notification system and admin controls. Do not create parallel sources of truth.
2. Every database change is a new ordered migration. Never rewrite an applied migration.
3. Enforce authorization in PostgreSQL/RLS and trusted server-side functions; UI hiding is not authorization.
4. Preserve financial invariants: purchased and promotional coins remain distinguishable; all wallet changes are ledger-backed, idempotent, auditable and server-authorized.
5. Derive rankings and progression from trusted events. Clients must never submit authoritative balances, earnings, streak totals, battle scores or achievement completion.
6. Use feature flags for staged rollout. Do not enable production payment, payout, account deletion or irreversible actions without explicit operational approval.
7. Keep private identity, payment, moderation and account data out of public profile, LIVE and leaderboard responses.
8. Every feature requires automated regression checks, migration review, typecheck/build and security review before release.

## Existing implementation to reuse

Repository inventory already includes:
- Account centre: `src/AccountCenter.tsx`, `docs/ACCOUNT_TOOLS.md`, account preference and moderation migrations.
- Profile and social graph: profile identity/appearance and social graph migrations.
- Wallet and recharge: `src/WalletTopUp.tsx`, `src/WalletPackagesAdmin.tsx`, `scripts/check-wallet-topups.mjs`, existing coin package catalogue/seed, payment configuration and financial-integrity migrations. **The existing coin packages are authoritative and must be reused unchanged** unless the owner separately requests a package/pricing change; do not create duplicate packages or reseed/overwrite package IDs, prices or display order.
- Gifting and gifter progression: gift catalogue, gifting ledger, gifting controls, gifter-level program and admin gifter badge management.
- LIVE viewer and battle foundations: viewer rankings/guardians, LIVE battle and Power-Up migrations, battle write protection, invitations, validation and realtime publication.
- Existing admin promotional coin campaigns and user-recipient snapshot migrations.

Before coding each workstream, inspect the current implementation and migrations on the branch being changed. This inventory is a starting point, not proof that every requested capability is complete.

## Workstreams

### 1. Multi-account switching
- Securely associate multiple independently authenticated accounts with an explicitly approved account-switching mechanism.
- Require re-authentication/step-up verification for sensitive actions and account linking/unlinking.
- Isolate active account identity, tokens, cached data, notifications and realtime subscriptions during switches.
- Never treat a client-provided user ID as proof of identity.
- Add session revocation, device/session visibility, rate limits and audit events.

### 2. Get Coins and Recharge Centre
- Reuse the existing coin packages, top-up flow, payment provider configuration and immutable transaction ledger. Do not create duplicate coin packages or modify existing package IDs, prices, currencies or display order as part of Phase 10.
- Add a unified recharge centre for package discovery, supported payment methods, payment status, receipts, purchase history and support/dispute entry points.
- Verify provider webhooks server-side; enforce signature validation, idempotency, replay protection and amount/currency reconciliation.
- Preserve purchased versus promotional coin provenance and refund/chargeback reversals.
- Never expose provider secrets or allow client-side balance mutation.

### 3. Get App download centre
- Provide official platform download links, QR code, release notes, supported versions and update status.
- Store release metadata in an admin-controlled source; validate URLs and restrict them to approved official domains.
- Do not fabricate store listings or claim an app release exists until its store URL and version are verified.

### 4. Profile biography and customisation
- Extend existing profile identity and appearance data rather than creating a second profile record.
- Support biography, approved links, profile imagery/theme, creator/business presentation and selected earned badges.
- Enforce length, URL, media and moderation policies.
- Respect private-account, block and visibility rules in every public query.

### 5. Account and privacy settings
- Consolidate existing account preferences, privacy, messaging, LIVE, discovery, security and notification controls.
- Provide clear descriptions and effective-state feedback.
- Enforce each preference in database policies and server-side operations.
- Add account export/deletion workflows with retention, legal-hold and financial-record exceptions documented before activation.

### 6. Creator and business monetisation
- Separate gross gifts, platform fees, adjustments, refunds, payable balance and payout status.
- Reuse trusted gifting/financial ledger events; do not infer earnings from client display values.
- Add eligibility, onboarding, tax/payment profile handling, payout review, statements and audit history.
- Keep business monetisation permissions distinct from ordinary creator permissions.
- Payout execution requires provider-specific compliance and explicit operational sign-off.

### 7. LIVE viewer management
- Reuse existing LIVE room, viewer ranking, guardian/moderation and realtime infrastructure.
- Provide host/moderator tools for viewer list, viewer count, mute/restrict/remove/block/report and supporter highlights.
- Apply room membership, block, privacy and moderator permission checks on every action.
- Minimize personal data and avoid exposing private viewer information to other viewers.

### 8. Rangers programme — gated
- Do not implement, assign roles, grant permissions or display programme membership until the programme owner approves its exact meaning and rules.
- Required definition: purpose, duties, eligibility, application/appointment process, age and regional restrictions, training, moderation authority, prohibited conduct, escalation, privacy, compensation/rewards (if any), suspension/removal, appeals and audit requirements.
- Once approved, model it as a separately permissioned programme with least-privilege roles, training acknowledgement, expiry/review and auditable decisions.
- Until then, no Rangers permissions or operational claims are enabled.

### 9. Gifter management
- Reuse the existing global gifter level program, reference badge assets, gift ledger and admin badge controls.
- Keep global gifter progression distinct from creator-specific fan-club progression.
- Provide privacy-aware gift history, earned badges, supporter analytics and administrative correction/revocation with audit.
- Public surfaces expose only approved display data, never private transaction details.

### 10. Teams, leaders, members and rankings
- Add team lifecycle, ownership/leader succession, invitations, applications, roles, membership history, branding, moderation and disputes.
- Define team ranking formulas using server-verified events and published scoring windows.
- Prevent self-awarded points, duplicate event processing, collusion and unauthorized team administration.
- Respect blocks, private accounts and user visibility settings.

### 11. Friendship, LIVE, messaging and community streaks
- Define separate streak types and eligibility events; do not merge friendship, LIVE attendance, messaging and community activity into one counter.
- Specify time-zone/day-boundary rules, minimum qualifying activity, grace windows, recovery and anti-spam limits.
- Calculate progression from deduplicated server-side events.
- Give users visibility controls and explain how each streak is earned.

### 12. Match Power-Ups and advanced battle scoring
- Extend existing battle Power-Up and scoring foundations.
- Publish scoring rules, limits, expiry, eligible participants and tie-breakers.
- Validate all purchases/consumption against the wallet ledger and all score events against trusted battle state.
- Make score processing idempotent and auditable; prevent replay, client score injection and duplicate multipliers.
- Preserve a clear separation between promotional Power-Ups and paid entitlements.

### 13. Achievements, rewards, badges and milestones
- Build a shared achievement catalogue with versioned definitions, eligibility rules, event sources, reward types and expiry.
- Calculate awards server-side from verified events and make award processing idempotent.
- Distinguish cosmetic badges, points, promotional coins and redeemable benefits.
- Require approval and audit for manual grants/revocations; prevent duplicate or retroactive reward issuance.
- Integrate profile, LIVE, team, gifter, creator and community surfaces without duplicating progression state.

## Shared data and service boundaries

The implementation should reuse existing tables and services wherever possible. New schema should be added only after a migration-by-migration inventory. Expected logical domains (not prescriptive table names) are:
- account links and device sessions;
- app release metadata;
- profile presentation preferences;
- monetisation eligibility, payout statements and payout review;
- LIVE moderation actions and viewer presentation preferences;
- teams, roles, membership and ranking snapshots;
- typed streak definitions, event ledger and current state;
- battle Power-Up entitlements and immutable scoring events;
- achievement definitions, awards, reward grants and audit records.

All new event-driven processing must use stable event IDs, unique constraints/idempotency keys, server timestamps, actor attribution and auditable correction paths. Public read models must be deliberately allowlisted.

## Required verification gates

- Migration ordering, clean application and rollback/recovery review.
- RLS tests for anonymous, owner, friend, blocked user, team leader, moderator, creator/business and platform-admin roles.
- Wallet invariants, webhook signature/idempotency/replay tests and refund/chargeback tests.
- Account-switch isolation and session-revocation tests.
- Privacy and block enforcement across profile, LIVE, search, team and leaderboard surfaces.
- Realtime authorization and reconnect tests.
- Streak boundary/time-zone and duplicate-event tests.
- Battle score and Power-Up anti-replay/anti-injection tests.
- Achievement duplicate-award and manual-revocation tests.
- Typecheck, lint, focused regression scripts and production build.
- Secret scan, dependency/license review and deployment configuration review.

## Release plan

1. Complete a focused audit of existing code, schema, policies, triggers, edge functions and tests for all workstreams.
2. Publish a dependency map and identify what is already complete, partial, missing or unsafe.
3. Implement in small independently reviewable PRs, beginning with account/profile/privacy foundations and reusing the wallet/LIVE/gifter/battle systems.
4. Add database migrations and regression tests with each feature; do not bundle unrelated schema changes.
5. Merge only after required CI and security checks pass.
6. Apply hosted database migrations and deploy only through the approved production release process.
7. Keep Rangers disabled until programme rules are formally approved.

## Acceptance criteria

A workstream is complete only when its UI, backend, database authorization, admin controls (where applicable), observability, automated tests and integration behavior are verified. A design document, placeholder screen, migration file alone or passing typecheck is not sufficient evidence of production readiness.
