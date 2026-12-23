# Phase 12B — Department RBAC security design and live-schema audit

**Repository:** `ravaunrichards/Tikora`  
**Code baseline:** `main` as inspected on 2026-12-23  
**Database:** production Supabase project, read-only inspection  
**Status:** design and audit only; no schema, permission, user, secret or production changes were made.

## Executive result

The current Admin Centre cannot safely be expanded by adding department names to the frontend role union. The deployed database currently has a two-role administrator model and a shared legacy authorization helper. Department staff need a separate, explicit permission contract before they can be granted access.

## Verified live database facts

Read-only catalog inspection confirmed:

- `public.tikora_admins` has `user_id`, `role`, `created_at` and `created_by`.
- Its role constraint permits only `super_admin` and `admin`.
- RLS is enabled. Authenticated users can select only their own admin grant; authenticated users have no direct insert or update privileges on this table.
- `public.require_tikora_admin()` is SECURITY DEFINER and accepts only a signed-in user whose current row has role `admin` or `super_admin`.
- Existing administrative SECURITY DEFINER RPCs generally call `require_tikora_admin()`. The current helper therefore grants the same legacy admin class access to these operations; it does not distinguish departments.
- `public.admin_set_role(text,text)` independently requires `super_admin`, and currently permits only `admin`, `super_admin` or `remove`.
- `public.tikora_admin_audit_log` has RLS enabled, no client SELECT/INSERT/UPDATE privileges for `authenticated`, and service-role access. The audit table is not directly exposed to browser clients.
- The current UI role union and tabs match this two-role model. Client-side tab visibility is not an authorization boundary.

The database function inventory includes account, report, verification, wallet, gift, gifter, promotional-coin, LIVE-battle and LIVE PRO operations. These are separate contracts and must not be treated as one permission merely because they currently share the legacy helper.

## Compatibility decision

Keep the existing `tikora_admins` two-role contract intact during the first RBAC rollout:

1. Existing `super_admin` and `admin` accounts continue to use their current, tested legacy paths until each operation is explicitly migrated.
2. Do not add `moderator`, `finance`, `verification_reviewer`, `live_operator` or other department names to the existing role constraint yet.
3. Introduce a separate department assignment and permission catalog only after the repository migration history is reconciled and a disposable Supabase migration replay is available.
4. New department users must be resolved through a server-issued access context; the frontend must not infer authority from a role label, email, profile metadata or locally cached state.
5. Existing legacy RPCs must remain unavailable to department-only users until each is replaced or wrapped by an operation-specific permission check. Never weaken `require_tikora_admin()` to make department access appear to work.

## Phase 12B.1 — RBAC schema foundation added to the review branch

The additive migration `20261223150000_phase12_admin_rbac_foundation.sql` now defines:

- A constrained department role catalogue and permission catalogue.
- Role-to-permission mappings with explicit grant/deny effect.
- User role assignments with global, queue or resource scope, grantor, reason, expiry and revocation metadata.
- RLS on all four tables and no direct browser-client table privileges.
- `tikora_admin_has_permission(permission, scope_type, scope_id)`, a fail-closed SECURITY DEFINER resolver with fixed search path, active-role check, expiry/revocation checks, scope matching and explicit-deny precedence.
- `admin_get_access_context()`, which returns only the authenticated caller's legacy flags and scoped permission assignments (including deny entries), without email or financial/private data.
- A conservative set of department permission templates. Finance templates do not include payout approval or direct balance adjustment; no role template grants Super Admin.

Compatibility safeguards:
- Existing `tikora_admins` role constraint and `require_tikora_admin()` remain unchanged.
- Existing admin RPCs are not yet migrated to the new resolver.
- Legacy `admin` does not automatically receive any department permission.
- No role-assignment mutation RPC is included yet. Assignment/revocation must be introduced with audited Super Admin authorization, separation of duties and approval workflow.
- No new assignment has been created for any user.

A static regression test was added at `tests/phase12-admin-rbac.test.mjs`; the repository CI also replays all migrations against its disposable local Supabase stack. Neither this migration nor any permission assignment has been applied to the hosted production project.

## Target permission contract

Use stable permission keys in the form `<department>.<resource>.<action>`, for example:

| Permission | Intended access |
|---|---|
| `admin.access.read` | View own staff access context |
| `accounts.profile.read` | Read a redacted account summary |
| `accounts.status.restrict` | Apply an approved account restriction |
| `moderation.case.read` | Read assigned moderation cases |
| `moderation.case.decide` | Record an authorised moderation decision |
| `live.room.read` | Read LIVE room operational state |
| `live.room.moderate` | Perform approved room moderation |
| `verification.case.read` | Read assigned verification cases |
| `verification.case.review` | Submit a verification decision |
| `wallet.transaction.read` | Read permitted financial transaction summaries |
| `wallet.refund.propose` | Propose a refund through the provider workflow |
| `wallet.refund.approve` | Approve an eligible refund, with separation of duties |
| `payout.case.read` | Read payout cases and status |
| `payout.case.approve` | Approve a payout through its canonical workflow |
| `platform.config.read` | Read non-secret configuration summaries |
| `platform.config.change.propose` | Propose a validated configuration change |
| `platform.config.change.approve` | Approve a high-impact configuration change |
| `audit.event.read` | Read redacted audit events |

Permission checks must evaluate actor, permission, resource scope, assignment state, expiry and any explicit deny. Initial rollout should support only documented global or assigned-queue scopes; do not accept arbitrary scope JSON from the client.

## Initial role templates

Role templates are permission bundles, not substitutes for server-side checks. Assign only permissions that have a tested backend enforcement path.

- **Super Admin:** all approved platform permissions; privileged actions still require step-up and audit controls.
- **Platform Administrator:** explicitly assigned operational departments; no implicit finance, private evidence, credentials or security-secret access.
- **Moderator:** assigned moderation/report/LIVE queues only.
- **Finance Staff:** payment, recharge, refund, reconciliation and payout permissions; no private content evidence or private messages by default.
- **Verification Reviewer:** assigned verification queue and minimum necessary evidence access.
- **Creator/Business Support:** limited creator/business profile and support-case context.
- **Security Analyst:** approved security signals and case records only.
- **Read-only Auditor:** redacted read-only views and controlled audit export.
- **Infrastructure Operator:** health and approved operational runbooks; no user-content or financial access by default.

Rangers remains unavailable until its purpose, eligibility, duties, authority, training, safeguards, oversight and appeals are approved.

## Required backend implementation sequence

### 12B.1 — Permission data model

- Add normalized role-template, permission-catalog, role-permission and user-assignment records in a reviewed migration.
- Use constrained permission keys and scope types; reject unknown permissions and unknown scopes.
- Store grantor, creation time, expiry, revocation and reason.
- Enable RLS and keep direct browser writes disabled. Mutations go through narrow server-side functions.
- Keep the audit log service-only and append-only; record grant, revoke, expiry and denied privileged attempts.

### 12B.2 — Authorization primitives

- Add a server-side permission resolver that fails closed for missing, expired, revoked or ambiguous grants.
- Keep legacy `require_tikora_admin()` semantics unchanged during migration.
- Add operation-specific checks to each new or migrated RPC/Edge Function/API route.
- Never accept actor IDs from payloads; derive actor identity from the verified Supabase session.
- Use fixed search paths and explicit EXECUTE grants. Do not create public SECURITY DEFINER functions with broad default execution.
- Ensure scopes are checked against the actual target row, not just a client-supplied scope label.

### 12B.3 — Access context and UI

- Expose a minimal server-generated access context containing staff identity, effective permissions, scopes, expiry and policy version.
- Build department navigation from that context; hide unavailable departments but still enforce every operation on the server.
- Show only fields allowed by the current permission, especially email, wallet totals, verification evidence and security data.
- Preserve the existing Admin Centre route and all current child components.

### 12B.4 — Operation migration order

1. Read-only overview and redacted account lookup.
2. Verification queue and reviewer decisions.
3. Moderation reports and account restrictions.
4. LIVE room/participant moderation.
5. Financial read-only reconciliation.
6. Refund and payout proposals/approvals with separate actors.
7. Infrastructure and platform configuration changes with step-up and two-person approval.

Do not expose an operation to a department until its backing RPC/Edge Function is migrated and its negative tests pass.

## Mandatory regression tests

- Ordinary authenticated user: denied access to every staff context and operation.
- Department user: allowed only the exact assigned permission and scope.
- Same department, wrong queue/resource: denied.
- Expired, revoked or unknown assignment: denied immediately.
- Admin without finance grant: denied finance data and mutation paths.
- Verification reviewer: cannot access payment, private messages or platform secrets.
- Finance staff: cannot access verification evidence or moderation evidence.
- Moderator: cannot view wallet totals, payout records or secret configuration.
- Read-only auditor: all writes denied, export redacted and audited.
- Super Admin: allowed only through the documented privileged path; sensitive operations still require reason, step-up, approval and audit.
- Cross-account, cross-queue, forged actor ID, stale permission cache and replay attempts: denied.
- Audit failure: critical mutation fails closed or is durably recorded through a transactional outbox; never silently succeed without an audit trail.
- Direct table grants, RLS policies and RPC EXECUTE grants are tested independently of UI visibility.

## Release boundary and blockers

- The current repository maintenance record documents migration-history reconciliation requirements. The live migration list was inspected, but this design does not apply or reconcile migrations.
- No production migration, test data mutation, permission assignment, provider operation, secret change, deployment or merge was performed.
- Before implementation, create the migration through the repository's Supabase CLI workflow, replay it against a disposable local/branch database, run advisors and role-matrix tests, then submit it for review.
- Do not mark Phase 12B complete until the server permission resolver, migrated endpoints, access-context UI and negative tests are all present and CI passes on the exact PR head.


## Phase 12B.2 — Access-context UI integration

The existing Admin Centre now requests `admin_get_access_context()` for an already-authorised legacy administrator and displays the returned department permission assignments in the existing Overview. The display includes permission key, grant/deny effect, scope type and role template; it does not expose private staff data or grant new access. The existing Admin Centre route, legacy `tikora_admins` gate, tabs and operation handlers remain unchanged.

This is an informational UI integration only. It does **not** yet admit department-only staff into the Admin Centre, hide every operation by department, or authorize any RPC/Edge Function. The backend operations continue to use their existing authorization contracts until migrated individually. Do not assign department roles or release the UI separately from the migration that creates `admin_get_access_context()`.


## Phase 12B.3 — Scoped, minimised account profile read

Added `20261223160000_phase12_admin_account_profile_read.sql` with a separate `admin_list_account_profiles(search)` RPC for department-based account lookup. It checks `accounts.profile.read` against each actual target user's resource scope through `tikora_admin_has_permission()`, caps results at 100, limits search length, and returns only user ID, display name, username and account creation time. It deliberately excludes email, wallet balances, phone, private messages and moderation evidence. The existing `admin_list_accounts()` RPC and its legacy admin contract remain unchanged. This new RPC is not wired to the existing all-admin account table; department access is not enabled until staff assignment and negative tests are complete.

Static regression assertions cover target-resource permission checks, bounded results, minimised columns and authenticated-only execution. CI migration replay and exact-head test/build status are required before treating this slice as validated.


## Phase 12B.4 — Two-person department assignment and revocation

Added `20261223170000_phase12_admin_assignment_workflow.sql`. Department assignments are requested by a legacy Super Admin and remain pending until a different legacy Super Admin independently approves them. The requester cannot approve or reject their own request. Super Admin-only, bounded RPCs expose pending/history and assignment history without direct table access.

All grants are time-limited to between one hour and 90 days. Self-assignment and assignment to a legacy Super Admin are rejected. Duplicate pending and duplicate active assignments are rejected. Approval, rejection, expiry and revocation each create administrative audit events in the same transaction as the state change. Revocation is immediate, requires a reason and is available only to a legacy Super Admin. The mutation RPCs derive the actor from `auth.uid()`, use fixed search paths and explicit authenticated EXECUTE grants. Request review and revocation lock the target row to avoid concurrent duplicate decisions.

Only global and resource scopes are currently assignable. Queue-scoped grants remain disabled until a trusted queue registry can validate queue identifiers. The new workflow does not grant or alter legacy Super Admin status and does not make department-only accounts eligible for the existing Admin Centre route.

The repository's older generic Admin Centre security test now recognizes the intentionally distinct target-resource permission check for `admin_list_account_profiles`; it still requires legacy admin or Super Admin checks for other administrative RPCs. Static tests cover two-person approval, self-approval rejection, bounded expiry, audit outcomes, row locking, revocation, authenticated-only RPC execution and direct-table privilege closure.


## Phase 12B.4 — Two-person department assignment and revocation

Added `20261223170000_phase12_admin_assignment_workflow.sql`. Department assignments are requested by a legacy Super Admin and remain pending until a different legacy Super Admin independently approves them. The requester cannot approve or reject their own request. Super Admin-only, bounded RPCs expose pending/history and assignment history without direct table access.

All grants are time-limited to between one hour and 90 days. Self-assignment and assignment to a legacy Super Admin are rejected. Duplicate pending and duplicate active assignments are rejected. Approval, rejection, expiry and revocation each create administrative audit events in the same transaction as the state change. Revocation is immediate, requires a reason and is available only to a legacy Super Admin. The mutation RPCs derive the actor from `auth.uid()`, use fixed search paths and explicit authenticated EXECUTE grants. Request review and revocation lock the target row to avoid concurrent duplicate decisions.

Resource assignments now carry a permission-specific `scope_key` (for example, `account`, `report`, `moderation_case`, `live_room`, `verification_case`, or `payment_transaction`). The permission resolver requires both the exact resource UUID and the matching resource key, preventing a coincidentally equal UUID in another domain from inheriting access. Global assignments are restricted to the read-only auditor and infrastructure operator templates. Queue-scoped grants remain disabled until a trusted queue registry can validate queue identifiers.

The new workflow does not grant or alter legacy Super Admin status and does not make department-only accounts eligible for the existing Admin Centre route. The older generic Admin Centre security test recognizes the intentionally distinct target-resource permission check for `admin_list_account_profiles`; it still requires legacy admin or Super Admin checks for other administrative RPCs. Static tests cover two-person approval, self-approval rejection, bounded expiry, typed resource scopes, audit outcomes, row locking, revocation, authenticated-only RPC execution and direct-table privilege closure.


## Phase 12B.4 — Two-person department assignment and revocation

Added `20261223170000_phase12_admin_assignment_workflow.sql`. Department assignments are requested by a legacy Super Admin and remain pending until a different legacy Super Admin independently approves them. The requester cannot approve or reject their own request. Super Admin-only, bounded RPCs expose pending/history and assignment history without direct table access.

All grants are time-limited to between one hour and 90 days. Self-assignment and assignment to a legacy Super Admin are rejected. Duplicate pending and duplicate active assignments are rejected. Approval, rejection, expiry and revocation each create administrative audit events in the same transaction as the state change. Revocation is immediate, requires a reason and is available only to a legacy Super Admin. The mutation RPCs derive the actor from `auth.uid()`, use fixed search paths and explicit authenticated EXECUTE grants. Request review and revocation lock the target row to avoid concurrent duplicate decisions.

Resource assignments carry a permission-specific `scope_key` (for example, `account`, `report`, `moderation_case`, `live_room`, `verification_case`, or `payment_transaction`). The permission resolver requires both the exact resource UUID and the matching resource key, preventing a coincidentally equal UUID in another domain from inheriting access. Global grants are restricted to the read-only auditor and infrastructure operator templates. Queue-scoped grants remain disabled until a trusted queue registry can validate queue identifiers.

## Phase 12B.5 — Super Admin assignment management UI

The existing Admin Centre's Super Admin-only Administrator Access section now includes department assignment request, independent approval/rejection, assignment history and immediate revocation controls. The form requires a target user UUID, role template, typed scope, reason and expiry. It submits requests only; the target gains no access until a different Super Admin approves. Pending requests created by the current reviewer cannot be approved or rejected by that same account. All actions use protected database RPCs and refresh server-reported history.

The UI offers only currently supported global/resource scope combinations. Resource types are role-filtered, and the backend independently validates the role/resource combination. Global grants are limited to the read-only auditor and infrastructure operator templates. Queue scope remains disabled pending a trusted queue registry. Legacy admin-role management remains separate and unchanged.

The generic Admin Centre security regression now recognizes the intentionally distinct target-resource permission check for `admin_list_account_profiles`; it still requires legacy admin or Super Admin checks for other administrative RPCs. Static tests cover two-person approval, self-approval rejection, bounded expiry, typed resource scopes, audit outcomes, row locking, revocation, authenticated-only RPC execution and the Super Admin UI contracts.


Assignment requests and approvals also re-check that the target account is active and the role template remains active and compatible with the typed resource scope. This prevents a pending request from being approved after the target becomes restricted or its role policy changes.
