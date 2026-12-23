# Phase 12 — Complete Admin Centre & Super Admin Control

## Status and delivery boundary

This document is the Phase 12 architecture and implementation contract for the TIKORA Main Repository. It is a foundation deliverable, not a claim that all listed departments are implemented or production-ready. Implementation must proceed in small, independently reviewable pull requests. Do not apply production migrations, change production secrets, deploy services, or merge a draft PR without the required review and passing checks.

## Product objective

Provide one centralised, responsive Admin Centre for authorised TIKORA staff. The centre is a navigation and operational-control shell over existing domain systems, not a replacement for them. It must preserve existing user-facing workflows and canonical records.

## Non-duplication and compatibility rules

Before each implementation slice, inspect the current main branch and all relevant open feature PRs. Reuse existing canonical records, RPCs, Edge Functions, services and audit ledgers. In particular:

- Reuse the existing Supabase Auth identities, profile/account lifecycle and role/permission foundations; never create a second account directory or authentication system.
- Reuse the existing wallet, coin packages, purchased/promotional coin accounting, gift events, recharge history and financial audit records. Do not create a parallel wallet, coin package catalogue, balance, or ledger.
- Reuse the existing gift catalogue and `gift_assets` registry and the Gift Animation Studio implementation already introduced on its feature branch.
- Reuse existing verification applications, private evidence storage, reviewer workflows, appeals and LIVE PRO membership/entitlements.
- Reuse existing Friends/followers/following, Fan Club, global gifter progression and badge records, team/battle/ranking, moderation, LIVE room and LiveKit records.
- Reuse the existing reports/support/complaints records, notifications, recommendation and analytics sources where available.
- Do not infer missing financial or audience data. Show unavailable/not collected states rather than fabricate metrics.
- Rangers remains gated until programme purpose, eligibility, duties, authority, training, safeguards, oversight and appeals are formally approved.

Relevant in-flight work must be preserved and reconciled rather than duplicated. This includes the open wallet/Gift Animation Studio, verification/LIVE PRO, gifter badge, LIVE operations, creator centre and other Phase 10/11 PRs. Branch stacking and migration dependencies must be documented in each follow-up PR.

## Admin Centre navigation and departments

### A. Super Admin Headquarters
- Platform overview: active users, creator/business counts, content volume, LIVE sessions, moderation queues, payment/recharge health, payout queues, incidents and service health.
- Cross-department navigation, saved operational views and global search with permission-aware results.
- Operational alerts, incident timeline, maintenance status and change announcements.
- Read-only executive summaries by default; sensitive actions open a separately authorised workflow.

### B. User and account management
- Search by exact username, public profile identifier or permitted account attributes; filter and paginate safely.
- View account status, profile summary, verification state, safety history and relationship summaries according to role.
- Actions: warn, restrict, suspend, reinstate, deactivate, request review and escalate.
- Destructive or high-impact account actions require reason codes, confirmation, policy reference and (where configured) second-person approval.
- Never expose passwords, access/refresh tokens, private messages, private media or unnecessary personal data.

### C. Creator and business management
- Creator/business account overview, public profile and programme status.
- Creator support, content/publishing state, Fan Club and LIVE PRO status.
- Business profile and commerce status, promotions and compliance queues.
- No manual changes to earnings or entitlements outside the canonical audited workflows.

### D. Content and video moderation
- Unified review queues for reported videos, posts, comments, profiles, LIVE content and media.
- Evidence/context viewer with privacy-aware access and limited retention.
- Policy reason taxonomy, severity, decision, appealability and reviewer notes.
- Actions include dismiss, label, age/restrict, remove, restore, escalate and refer to specialist review.
- Preserve original evidence and decision history; do not silently overwrite moderation outcomes.

### E. LIVE Control Centre
- Live room status, host, co-hosts, guest participants, viewer activity, room settings and provider connectivity.
- Room-level moderation, participant removal/ban, chat controls, gift pause state and incident escalation.
- LIVE host/co-host monitoring must distinguish hosts, Co-Hosts, Multi-Guest participants and viewers.
- Battle/match management shows match state, participants, scoring source, event history and dispute workflow.
- No administrator control may impersonate a host or silently publish media. Destructive room actions require a reason and audit record.

### F. Gifts and Gift Animation Studio
- Manage the existing gift asset registry and catalogue associations.
- Draft, preview, publish, archive and roll back approved animation configurations.
- Validate HTTPS media sources, allowed formats, size/duration and safe rendering.
- Preview uses the same renderer as LIVE; no arbitrary scripts, embedded executable content or untrusted SVG.
- Changes are versioned and auditable. Preserve the existing gift catalogue and gift-event records.

### G. Coins, recharge and wallet transactions
- Read-only wallet and transaction search by authorised identifiers.
- Recharge, provider capture, webhook and reconciliation status.
- Purchased and promotional coin sources remain distinct where the existing ledger distinguishes them.
- Manual adjustments, reversals or corrections must be server-side, idempotent, reason-coded, bounded, dual-approved when material, and recorded in the existing financial audit ledger.
- Never edit balances directly or mint coins through a client-side action.

### H. Payments, refunds and financial monitoring
- Provider transaction status, capture/refund/dispute records, webhook delivery and reconciliation exceptions.
- Refund workflows must use the provider and canonical transaction records; never promise a refund solely from an admin UI state change.
- No raw card data or provider secrets displayed.
- Financial dashboards distinguish confirmed, pending, failed, reversed and disputed states.

### I. Monetisation and payouts
- Creator monetisation eligibility, policy status, revenue sources, settlement and payout status.
- Separate gross gift coins from cash earnings, payable balances and completed payouts.
- Advertising, subscriptions, brand partnerships and payouts remain disabled until their contracts, ledger, tax/compliance, provider and reconciliation requirements are implemented and verified.
- No payout approval based solely on client-submitted values.

### J. Verification and LIVE PRO
- Use the existing verification categories, applications, private evidence, reviewer decisions, appeals and revocation.
- Use the existing LIVE PRO membership and entitlement model; membership is not identity verification.
- Evidence access uses short-lived signed URLs issued only after server-side role and queue checks.
- All decisions and evidence access are audited.

### K. Friends, followers, Fan Clubs, gifters, teams and Rangers
- Privacy-aware account relationship summaries and moderation tools.
- Fan Club membership, creator ownership and subscription status where implemented.
- Existing global gifter progression and reference badge assets; do not recalculate or duplicate canonical thresholds.
- Team membership and rankings use existing team and ranking records.
- Rangers controls remain unavailable until its rules are approved.

### L. Rankings and recommendation management
- Inspect ranking inputs, freshness, policy filters, integrity signals, suppression and appeal history.
- Any manual override must be scoped, time-limited, reason-coded, reversible and audited.
- Fraud/ranking signals are evidence for review, not automatic proof of wrongdoing.
- Do not expose private user-level recommendation features to unauthorised staff.

### M. Reports, complaints and appeals
- Unified intake and queues with ownership, severity, status, SLA, escalation and resolution.
- Preserve submitter privacy and prevent reviewers from accessing unrelated private records.
- Appeals must be reviewed by a different authorised person when feasible; record original decision and appeal outcome.

### N. Security and fraud prevention
- Risk signals, suspicious login/activity, payment abuse, gift/recharge anomalies, account takeover indicators and moderation abuse.
- Case management with evidence, confidence, severity, reviewer and disposition.
- Automated containment must be explicitly policy-approved, bounded and reversible.
- Do not expose detection rules or sensitive security telemetry to roles that do not need it.

### O. Notifications, announcements, advertising and promotions
- Draft, preview, schedule, target, publish, pause and retire platform announcements and notifications.
- Respect user notification preferences and lawful consent.
- Ad campaign and promotion controls must show eligibility, targeting scope, spend/limits, delivery and review state.
- No ad spend, paid promotion or bulk notification may be launched without explicit permission and confirmation.

### P. Marketplace and commerce
- Seller/business onboarding, listings, catalogue moderation, order/refund/dispute state and policy enforcement.
- Keep commerce settlement separate from creator gift/recharge ledgers unless a reviewed accounting design explicitly links them.
- Do not expose payment credentials or private customer details unnecessarily.

### Q. Platform configuration and feature flags
- Typed, validated settings with environment scope, owner, description, safe default and rollback.
- Feature flags support gradual rollout, allowlists, kill switches and audit history.
- Separate staging and production settings; no secret values in UI or logs.
- High-risk changes require step-up authentication and two-person approval.

### R. API, backend, database and infrastructure monitoring
- Service health, API error rates, latency, queue depth, webhook status, Edge Function failures and provider connectivity.
- Database connection, migration state, backup/restore evidence, storage usage and infrastructure status.
- Read-only diagnostics by default. No arbitrary SQL console or direct production data editing.
- Operational controls (restart, pause, deploy, migration) remain in the existing deployment workflows and require explicit change approval.

### S. Audit logs and operational analytics
- Immutable append-only audit events for administrative access and actions.
- Search by actor, role, department, target, action, time, request/correlation ID and outcome.
- Export is permission-controlled, logged and redacted.
- Dashboards distinguish live measured data, delayed aggregates, estimates and unavailable data.

## Role-based access control

Use least privilege and server-side enforcement. UI hiding is not authorization.

Initial role templates (custom grants remain possible):
- **Super Admin:** platform-wide configuration and access administration, subject to step-up authentication, protected-action controls and immutable audit.
- **Platform Administrator:** assigned operational departments; no automatic access to finance, credentials or security secrets.
- **Moderator:** assigned content/report/LIVE queues and approved moderation actions only.
- **Finance Staff:** recharge, payment, refund, reconciliation and payout workflows; no content evidence or private messages by default.
- **Verification Reviewer:** assigned verification queue and minimum necessary evidence access; no finance or platform configuration.
- **Creator/Business Support:** limited profile/programme support and case context; no direct financial adjustments.
- **Security Analyst:** risk signals and security cases; no unrestricted content or finance access.
- **Read-only Auditor:** approved read-only views and audit exports; no mutation permissions.
- **Infrastructure Operator:** health/diagnostics and approved operational runbooks; no user-content or financial access by default.

Permission model:
- Department + resource + action + scope (for example, `moderation.case.read`, `moderation.case.decide`, `wallet.transaction.read`, `wallet.adjustment.propose`, `wallet.adjustment.approve`, `platform.feature_flag.update`).
- Scope can be global, assigned queue, region, account cohort or a specific resource.
- Explicit deny overrides grants. No wildcard grant to ordinary administrators.
- Role assignment, grant changes, privileged session creation and emergency access are themselves audited.
- Enforce separation of duties: requester and approver must differ for high-risk financial, access-control, security and platform-wide changes.
- Require step-up authentication for privileged sessions and re-authentication for sensitive operations; use short session lifetimes and revoke access promptly when roles change.
- Support temporary just-in-time grants with expiry, ticket/reason and automatic revocation.

## Sensitive action protocol

Every mutation must be authorised server-side and carry:
1. Authenticated actor and active role/grants.
2. Target resource and exact action.
3. Reason code and human-readable justification.
4. Request/correlation ID and idempotency key where retries are possible.
5. Before/after snapshot or safe structured diff (redacted).
6. Timestamp, outcome, policy/rule reference and approval chain.
7. Originating interface/service and relevant IP/device/session metadata, subject to privacy policy.

For high-impact actions (account termination, financial adjustment/refund/payout, global feature kill switch, role escalation, bulk notification, broad moderation action or production configuration change), require explicit confirmation and a second authorised approver. Log failed and denied attempts as well as successful actions. Never log passwords, tokens, raw payment details, signed URLs or secret values.

Audit events must be append-only to the application; corrections are new compensating events, never edits/deletions of historical audit rows. Restrict audit access, define retention and export policy, and alert on audit pipeline failure.

## Security and reliability requirements

- Server-side RBAC/RLS/Edge Function checks on every protected read and mutation.
- Deny by default; fail closed if role, scope, policy or audit-write requirements cannot be verified.
- Protect against IDOR, privilege escalation, CSRF where applicable, replay, duplicate requests, bulk-action abuse and unsafe file/media handling.
- Rate-limit search, exports, bulk actions and sensitive endpoints.
- Use pagination and bounded filters; redact sensitive fields by role.
- No service-role key, LiveKit API secret, payment secret or signing key in browser code.
- Audit log write must be transactionally coupled to the sensitive mutation where possible; otherwise use a durable outbox and fail closed for critical operations.
- Provide explicit empty, loading, stale, partial, permission-denied and provider-unavailable states. Never substitute demo values for production data.
- Monitor admin actions and alert on unusual privilege use, bulk changes, failed approvals and audit gaps.

## Core data model direction

Do not create tables until the existing schema has been inventoried. Expected logical concepts (implemented by reusing existing tables where present):
- admin roles, permissions, role-permission grants and scoped assignments;
- privileged sessions and just-in-time grants;
- admin action/audit events and approval requests;
- operational cases and case assignments;
- feature-flag/configuration versions and change history;
- admin dashboard preferences and saved filters.

Prefer normalized, constrained records, stable IDs, timestamps, actor references, explicit status enums, indexes for queue/search dimensions, RLS, and generated database types. Avoid duplicating domain-specific application records.

## Delivery slices and acceptance gates

1. **Phase 12A — Repository/schema inventory and RBAC threat model.** Map existing admin routes, role checks, audit tables/RPCs, Edge Functions and open PR dependencies. Identify gaps; no schema mutation.
2. **Phase 12B — Admin shell and permission-aware navigation.** Central dashboard shell, route guards, server-side permission contract, safe empty states and regression tests.
3. **Phase 12C — Audit and approvals foundation.** Append-only audit contract, approval workflow, redaction, failure handling and pgTAP tests.
4. **Phase 12D — Department integration.** Connect existing Gift Animation, Verification/LIVE PRO, moderation, LIVE, gifter/badge and wallet views one at a time.
5. **Phase 12E — Finance and monetisation operations.** Read-only reconciliation views first; mutations only after ledger/provider/idempotency/dual-approval tests.
6. **Phase 12F — Security, platform settings and infrastructure.** JIT access, feature flags, config history, health integrations and protected runbooks.
7. **Phase 12G — Operational analytics and final hardening.** Queue metrics, export controls, accessibility, mobile responsiveness, audit review and end-to-end role matrix.

Each implementation PR must include:
- Existing-system inventory and explicit reuse map.
- Threat model and permission matrix for changed paths.
- SQL/RLS/Edge Function tests where applicable, including cross-role and cross-account denial tests.
- Idempotency, audit completeness, redaction and separation-of-duties tests.
- Frontend typecheck, unit/integration tests, production build and responsive smoke.
- Disposable Supabase migration replay and migration-order review when SQL changes.
- Evidence of CI for the exact PR head.
- Rollback plan and production deployment prerequisites.

## Production release gates

- Reconcile hosted Supabase migration history with repository migrations before any production DDL. The current repository maintenance record documents migration history drift; do not apply Phase 12 migrations until reconciled.
- Preserve all existing open PRs and resolve branch dependencies; do not merge or deploy this documentation foundation as if it were a completed feature.
- No production migration, secret change, payment operation or infrastructure change is authorised by this specification alone.
- Production readiness is reported per department as PASS, FAIL, PARTIAL, NOT TESTED or NOT APPLICABLE with evidence.
