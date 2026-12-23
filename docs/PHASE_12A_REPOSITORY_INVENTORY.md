# Phase 12A — Admin Centre repository and security inventory

**Inspection target:** `ravaunrichards/Tikora`  
**Inspected ref:** `main`  
**Inspection date:** 2026-12-23  
**Purpose:** Establish the current implementation baseline before expanding the Super Admin dashboard. This is an inspection record, not a claim that the complete Phase 12 scope is implemented.

## Executive finding

TIKORA already has a substantial Admin Centre in `src/AdminCentre.tsx`, mounted from `src/App.tsx`, with responsive styling in `src/admin-centre.css`. It is not a blank-slate feature. Phase 12 must extend and consolidate this existing centre rather than create a second admin app, second role system, or duplicate domain records.

The existing UI is a tabbed control centre rather than the full enterprise department workspace requested in Phase 12. Its current overview uses protected dashboard RPC/API reads; it already has account, report, audit, administrator, wallet, verification, badge, diagnostics, provider and infrastructure panels.

## Existing Admin Centre inventory

The inspected `AdminCentre.tsx` currently declares:
- Roles: `super_admin` and `admin`.
- Tabs: overview, diagnostics, company management, accounts, LIVE PRO badges, gifter badges, verification, reports, audit, administrator access, Supabase control, LiveKit control, Render control, wallet, promotional gifts and payment merchants.
- Overview metrics: registered accounts, active accounts, banned accounts, posts, LIVE rooms, open reports, pending verifications and administrator count.
- Account search and status controls, LIVE PRO badge controls, report status workflow and administrative audit table.
- Super Admin-only navigation for administrator access and selected provider/infrastructure/payment controls.
- Separate component integrations for Diagnostics, Supabase, LiveKit, Render, verification, badges, wallet, company management, promotional gifts and payment merchants.

The root application already imports and mounts `AdminCentre`; do not add another root-level Admin route or a parallel admin entry point.

## Existing automated contract checks

The inspected package scripts already include:
- `check:livekit-admin-centre`
- `check:render-admin-centre`
- `check:supabase-control-centre`
- `check:account-verification-admin`
- `check:diagnostics-centre`
- `check:admin-foreign-key-indexes`
- Additional wallet, gifter badge, LIVE PRO, moderation, provider and infrastructure checks.

These checks assert server-side Super Admin enforcement for the provider control Edge Functions, server-side secret isolation, allowlisted provider actions, audit writes, verification review RPC contracts and selected UI wiring. The Phase 12 implementation must extend these tests rather than replace them.

## Important security observations to verify in implementation

1. The Admin Centre reads the current user's `tikora_admins.role` to choose visible UI sections. This is a navigation hint only; it must never be treated as the security boundary. Every sensitive RPC, Edge Function, API route and data read must independently enforce the actor's server-side role, permission and scope.
2. The current role union is only `super_admin | admin`. The broader Phase 12 roles (moderator, finance, verification reviewer, creator/business support, security analyst, infrastructure operator and auditor) are not represented by this component's role type. Do not add role labels to the UI before the authoritative permission schema and server enforcement exist.
3. The overview metrics are returned by the protected dashboard RPC/API. Keep real data provenance; do not fabricate creator earnings, payouts, advertising revenue, audience demographics or other metrics not supplied by canonical records.
4. Existing administrative actions and department panels use different RPC/API/Edge Function paths. Inventory each server contract and audit behavior before unifying them behind a permission service.
5. The current account table includes email and coin totals. Apply least-privilege field selection and redaction before exposing these columns to additional staff roles.
6. High-risk actions need reason codes, idempotency, durable audit records and dual approval where required. A client confirmation dialog alone is not a control.
7. Existing provider controls must remain isolated from browser secrets. Do not add a generic SQL console, arbitrary provider API proxy or direct production database mutation surface.

## Existing feature and PR dependencies

Preserve and integrate the existing systems rather than duplicate them:
- LIVE operations and LiveKit room/participant controls.
- Gift Animation Studio and existing `gift_assets` registry.
- Wallet, coin packages, recharge, gift events and financial audit ledger.
- Gifter badge progression and the reference-based badge assets.
- Verification applications, evidence access, reviewer decisions and appeals.
- LIVE PRO membership and entitlements.
- Creator Studio, Fan Clubs, relationships, teams, battles, rankings and moderation.

Review open PR dependencies before stacking implementation changes. In particular, the current feature branches for wallet/gift assets, verification/LIVE PRO, gifter badges and LIVE operations may contain work not yet present on `main`. Do not assume an open PR's code exists on `main`; compare and reconcile before integrating.

## Phase 12A implementation plan

### 12A.1 — Permission and route inventory
- Enumerate every admin UI action and its backing RPC, API endpoint or Edge Function.
- For each operation, record resource, action, scope, role requirement, sensitive fields, reason requirement, audit behavior, idempotency and approval requirement.
- Verify denial behavior with an authenticated non-admin, ordinary admin, Super Admin and cross-account attempts.
- Confirm the role lookup itself cannot grant access to privileged data.

### 12A.2 — Super Admin dashboard shell
- Retain the existing `AdminCentre` route and dashboard data source.
- Introduce a permission-aware department navigation model using server-issued grants; do not infer permissions from role-name strings alone.
- Group existing working panels under clear departments, with status labels for implemented, partial, planned and unavailable.
- Add a real operational alert/approval queue only when a canonical backend source exists.
- Add explicit loading, stale-data, partial-data, denied and provider-unavailable states.
- Ensure mobile navigation, keyboard access, accessible labels and responsive data tables.

### 12A.3 — Audit and approvals contract
- Reuse the existing audit log and canonical actor identity.
- Verify append-only behavior, redaction and failure handling at the database/server layer.
- Introduce a durable approval record only after schema inventory; enforce separation of requester and approver server-side.
- Record denied privileged attempts and failed audit writes.
- Add database-level regression tests for direct table grants, RLS, RPC execution grants and cross-role/cross-user denial.

### 12A.4 — Department consolidation
- First consolidate existing Admin Centre panels.
- Add new department panels only when their canonical backend data and authorization contracts are ready.
- Keep financial data read-only until the existing ledger, payment provider and reconciliation contracts support the required audited actions.

## Current status by area

| Area | Repository evidence | Phase 12 status |
|---|---|---|
| Existing Admin Centre shell | `src/AdminCentre.tsx` and `src/admin-centre.css` | Existing foundation |
| Basic platform overview | Protected dashboard read and eight metrics | Existing, limited |
| Accounts and reports | Existing admin RPC/API paths | Existing, needs permission expansion |
| Audit log | Existing audit table view | Existing, needs immutability/approval verification |
| Admin role management | Existing two-role selector | Existing, limited |
| Diagnostics and infrastructure | Dedicated diagnostics, Supabase, LiveKit and Render panels | Existing, specialised |
| Wallet, gifts and badges | Existing dedicated components | Existing, must preserve canonical ledgers |
| Verification and LIVE PRO | Existing dedicated components | Existing, preserve existing workflows |
| Fine-grained department RBAC | Not represented by current AdminCentre role type | Not yet evidenced |
| Two-person approvals | Not evidenced in inspected AdminCentre component | Not yet verified |
| Unified case/appeal operations | Separate workflows; complete unified contract not evidenced | Partial / not yet verified |
| Creator revenue, ad revenue and payouts | Not evidenced by current overview fields | Not yet verified |
| Commerce/marketplace operations | Not evidenced by current AdminCentre tabs | Not yet verified |
| Full recommendation/ranking controls | Not evidenced by current AdminCentre tabs | Not yet verified |

## Required validation before calling Phase 12A complete

- Complete the operation-to-permission inventory across all Admin Centre child components and backend contracts.
- Run the current project test, typecheck, build, admin-specific regression scripts and Supabase migration replay in the repository CI environment.
- Add role-matrix tests for all protected operations and direct database access.
- Inspect audit table policies, grants, triggers and mutation paths before claiming append-only enforcement.
- Check the exact open PR heads and migration dependencies before integrating feature branches.
- No hosted migration, production secret change, provider mutation, deployment or merge is authorised by this inventory.

## Release boundary

This inventory does not apply migrations, change production configuration, expose provider credentials, modify balances, approve payouts, change user permissions, merge PRs or deploy production services. Production readiness remains evidence-based and must be reported per department.
