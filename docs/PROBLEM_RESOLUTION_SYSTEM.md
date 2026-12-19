# Tikora Problem Resolution & Diagnostics System

## Objective

Make Tikora problems faster to identify, reproduce, repair, and verify. Diagnostics must explain what failed, where it failed, the likely cause, the safest next action, and whether the repair worked. Do not claim a problem is fixed merely because a retry succeeded.

## Core experience

Create an Admin Centre > System Health & Diagnostics area with:
- Overall health summary and last checked time.
- Service checks for web/API, Supabase connectivity and database access, authentication, storage, Edge Functions, LiveKit, Render deployment, payment provider configuration, and Android build/release health.
- Current incidents grouped by severity, affected feature, first seen, last seen, frequency, and status.
- Searchable error catalogue with plain-language explanations and guided resolution steps.
- A diagnostic report that can be copied/exported with correlation ID, timestamps, environment, affected component, sanitized error code, checks performed, and outcome.
- Re-run checks, retry transient operations, and verify recovery.
- Incident history, audit trail, ownership, and prevention notes.

## Diagnostic workflow

1. Detect: capture unexpected failures at UI boundaries, API calls, Supabase queries, Edge Functions, LiveKit room/token flows, payment operations, and deployment/build checks.
2. Classify: assign stable error code, category, severity, component, retryability, and user impact.
3. Correlate: attach a request/trace ID across client, server, and Edge Function logs where supported.
4. Explain: show a human-readable cause and the evidence supporting it. Clearly label uncertain diagnoses.
5. Guide: provide ordered repair steps, prerequisites, risk level, and rollback guidance.
6. Repair: allow safe, idempotent automatic actions only. Require confirmation for destructive, financial, permission, production configuration, or data-changing actions.
7. Verify: rerun the relevant health check and a feature-level smoke test. Mark resolved only when verification passes.
8. Prevent: record root cause, regression test, owner, and follow-up action for recurring incidents.

## Problem categories and resolution coverage

### Availability and backend
- API/server unavailable, timeout, 4xx/5xx responses, unhealthy deployment, missing environment configuration, dependency outage, rate limiting, and network/DNS/TLS failures.
- Distinguish service outage from authentication, authorization, validation, and client connectivity failures.
- Show health checks and recent deployment/version context.

### Supabase and data
- Connection failures, invalid project URL/key configuration, expired or invalid sessions, permission/RLS denials, missing tables/columns, migration drift, Edge Function failures, storage policy errors, query timeouts, and realtime subscription failures.
- Never expose service-role keys, access tokens, passwords, or raw secrets in diagnostics.
- Do not automatically weaken RLS or alter production data to make a check pass.
- Migration repair must be reviewed, ordered, and safe to rerun.

### Authentication and accounts
- Sign-up/login failures, email verification, password reset, session expiry, OAuth callback mismatch, blocked/banned accounts, role/permission mismatch, and profile provisioning failures.
- Explain the difference between invalid credentials, expired sessions, account restrictions, and backend outages.
- Never log passwords, one-time codes, or full authentication tokens.

### LiveKit and live features
- Missing/invalid LiveKit configuration, token issuance failures, room creation/join failures, participant connection/disconnection, microphone/camera permissions, device selection, network quality, stale rooms, recording, and broadcast state.
- Separate browser/device permission problems from server-side token and room problems.
- Provide a diagnostic checklist for host, co-host, viewer, and recording workflows without exposing room credentials.

### Payments and wallet
- Provider configuration, checkout creation, approval/capture, webhook signature verification, delayed webhook, duplicate event, failed/declined payment, currency/amount mismatch, wallet ledger mismatch, and recharge history issues.
- Never retry a capture or credit a wallet blindly. Use provider event IDs, idempotency keys, and ledger reconciliation.
- Never display admin payment environment variables or secrets to regular users.
- A payment is complete only after trusted server-side verification and a matching ledger entry.

### Frontend and user experience
- Blank/white screen, route not found, component crash, failed asset load, stale cache, broken navigation, form validation, responsive layout, and browser compatibility.
- Add route-level error boundaries and recovery actions that preserve safe user input where possible.
- Provide a reference to the failing route and release version without collecting unnecessary personal data.

### Android and delivery
- Build/toolchain failures, Capacitor sync issues, Gradle errors, signing configuration, permissions, network restrictions, install/startup crashes, and release artifact validation.
- Keep signing keys and credentials out of logs and diagnostic exports.

### CI, tests, and deployment
- TypeScript/typecheck, production build, migration validation, feature checks, unit/integration/e2e tests, dependency/security checks, Android build, deployment health, and post-deploy smoke tests.
- Report the exact failed job, command, log excerpt (redacted), commit, and suggested next step.
- Retry only transient failures; do not loop retries for deterministic code/configuration errors.

## Severity and incident lifecycle

- P0 Critical: security exposure, data corruption, payment integrity failure, or broad production outage. Escalate immediately; disable unsafe flows if necessary.
- P1 High: major user journey unavailable for many users.
- P2 Medium: feature degraded or workaround available.
- P3 Low: isolated cosmetic or low-impact issue.

Lifecycle: detected -> investigating -> identified -> repair proposed -> repair applied -> verification pending -> resolved. Also support reopened and acknowledged states. Preserve timestamps and audit history.

## Safe automated remediation policy

Allowed without additional confirmation only when demonstrably safe and idempotent, such as rerunning a read-only health check, refreshing a non-sensitive status, or retrying a known transient read request with bounded backoff.

Require explicit administrator confirmation for production restarts, configuration changes, schema changes, permission changes, account actions, data edits/deletions, payment actions, and deployment rollback. Never automatically disable security controls, loosen database policies, expose secrets, or modify balances.

Every repair action must record actor, timestamp, target, reason, before/after summary (excluding secrets), result, and verification evidence.

## Observability and privacy

- Use structured logs with stable error codes, severity, component, environment, release/commit, correlation ID, and timestamp.
- Redact credentials, tokens, cookies, payment data, private messages, and unnecessary personal information before storage or export.
- Apply role-based access: regular users see only safe, relevant guidance for their own issue; admins see operational diagnostics; sensitive configuration remains restricted.
- Set retention limits and access auditing for diagnostic data.
- Do not expose stack traces or infrastructure details to ordinary users.

## Test and acceptance requirements

- Unit tests for error classification, severity, redaction, retry policy, and incident lifecycle.
- Integration tests for Supabase, Edge Functions, LiveKit token/room flows, payment webhook verification, and health endpoints using test credentials and isolated data.
- End-to-end tests for reporting an issue, viewing guided steps, running a safe check, confirming a repair, and seeing verified resolution.
- Failure-injection tests for timeouts, offline mode, expired sessions, permission denial, malformed responses, duplicate webhooks, and unavailable dependencies.
- Verify diagnostics remain usable when the monitored service itself is down.
- Verify logs and exported reports contain no secrets or sensitive payment/authentication data.
- Every resolved production incident should have a regression test or a documented reason why one cannot be added.

## Delivery sequence

1. Audit existing error handling, health checks, scripts, CI workflows, Admin Centre navigation, and service integrations. Reuse existing checks; do not duplicate them.
2. Define shared error codes, redaction utilities, correlation IDs, and typed diagnostic result contracts.
3. Add service health checks and a diagnostics API with role-based access.
4. Build the Admin Centre diagnostics dashboard, incident detail, guided runbooks, and report export.
5. Add safe repair actions with confirmation and audit logging.
6. Add automated regression, integration, failure-injection, and end-to-end coverage.
7. Run all existing project checks plus new diagnostics checks; repair failures and rerun.
8. Deploy only after review and passing verification; run post-deployment smoke checks.

## Definition of done

- A user or administrator can identify the affected feature and obtain a useful, safe explanation.
- Each diagnostic points to evidence and a practical next step.
- Safe repairs are bounded, auditable, and followed by verification.
- Sensitive information is redacted and role-restricted.
- Existing functionality and existing checks are preserved.
- New checks run in CI and fail on regressions.
- No incident is marked resolved without successful verification.
