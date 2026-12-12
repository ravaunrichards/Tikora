# TIKORA Administration

This directory contains server-side administration capabilities for TIKORA. Administrative routes and actions must use verified server identity, database-backed role assignments, explicit permissions, and durable audit events. Client-provided role names, user metadata, and UI visibility are never authorization evidence.

## Current structure

- \`core/authorization.mjs\` — deny-by-default role/permission checks.
- \`core/audit-log.mjs\` — immutable audit event construction, redaction, append-only sink contract, and audited action runner.
- \`core/validation.mjs\` — bounded input validation for administrative endpoints.
- \`core/index.mjs\` — public exports for the admin core.
- \`test/\` — executable Node.js tests for permission boundaries and audit guarantees.

The product areas under this directory are organized by operational domain. A directory existing does not mean its admin UI, data adapter, policy, or production integration is implemented.

## Requirements for every privileged action

1. Resolve the current user from a verified server-side Supabase session.
2. Resolve staff roles from trusted server-side data. Never trust browser input, profile metadata, local storage, or hidden UI controls for roles.
3. Check an explicit permission with \`assertAdminPermission\` or \`runAuditedAdminAction\`.
4. Validate all identifiers and user-supplied values at the server boundary.
5. Persist audit events through an append-only adapter. If the start event cannot be persisted, do not execute the action.
6. Keep service-role keys, payment credentials, LiveKit secrets, and other credentials in server-side secret storage only.
7. Apply least-privilege database policies and never expose privileged database credentials to the web application.

## Development

\`\`\`bash
npm test --prefix admin
npm run check --prefix admin
\`\`\`

The audit module accepts a persistence adapter with an asynchronous \`append(event)\` method. The adapter must enforce append-only storage in the database; the in-memory test adapter is for tests only and is not production storage.

The admin core is a security foundation, not a claim that all admin product areas or production integrations are complete.
