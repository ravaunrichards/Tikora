# TIKORA Administration

This directory contains server-side administration capabilities for TIKORA. Administrative routes and actions must use verified server identity, database-backed role assignments, explicit permissions, and durable audit events. Client-provided role names, user metadata, and UI visibility are never authorization evidence.

## Implemented foundation

- `core/authorization.mjs` — deny-by-default role and permission checks.
- `core/audit-log.mjs` — immutable, redacted audit events and audited action execution.
- `core/validation.mjs` — bounded text, reason, enum, search, and pagination validation.
- `dashboard/dashboard.mjs` — privacy-safe aggregate dashboard snapshot.
- `users/account-management.mjs` — audited account-status changes using the existing profile status values.
- `moderation/review-queue.mjs` — report listing and audited report-resolution orchestration.
- `live-cohost-management/cohost-service.mjs` — LIVE co-host roster access and audited co-host removal.
- `test/` — executable permission, audit, and service tests.

The domain services use injected server-side repository adapters. This keeps database writes behind a trusted backend boundary and makes transactional behavior explicit. In particular, the moderation adapter must resolve the report and apply the target change in one database transaction.

The remaining product-area directories are not represented as complete merely because their folders exist. Each needs its own repository adapter, server endpoint, UI, database policy, tests, and production configuration before it can be called implemented.

## Requirements for every privileged action

1. Resolve the current user from a verified server-side Supabase session.
2. Resolve staff roles from trusted server-side data. Never trust browser input, profile metadata, local storage, or hidden UI controls for roles.
3. Check an explicit permission with `assertAdminPermission` or `runAuditedAdminAction`.
4. Validate all identifiers and user-supplied values at the server boundary.
5. Persist audit events through an append-only adapter. If the start event cannot be persisted, do not execute the action.
6. Keep service-role keys, payment credentials, LiveKit secrets, and other credentials in server-side secret storage only.
7. Apply least-privilege database policies and never expose privileged database credentials to the web application.

## Development

```bash
npm test --prefix admin
npm run check --prefix admin
```

The audit module accepts a persistence adapter with an asynchronous `append(event)` method. The adapter must enforce append-only storage in the database; the in-memory test adapter is for tests only and is not production storage.

The admin core and the first domain services are implemented and tested locally. They are not yet a deployed admin console or proof that every admin product area is production-integrated.
