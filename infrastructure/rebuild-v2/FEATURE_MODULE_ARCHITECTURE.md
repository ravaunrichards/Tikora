# TIKORA backend feature-module architecture

## Status and scope

The backend runtime under `infrastructure/rebuild-v2` now uses feature-owned route modules. The existing Render service topology, public route paths, Supabase project, JWT forwarding, RLS enforcement, Edge Function integrations, media worker, and guarded migration-release process remain in place.

This is an incremental refactor of the existing backend, not a replacement server or a second deployment platform.

## Runtime layout

```text
infrastructure/rebuild-v2/
├── src/
│   ├── server.js                 # HTTP bootstrap, auth context, gateway and lifecycle
│   ├── modules/
│   │   ├── index.js              # immutable feature registry / public module boundary
│   │   ├── identity/index.js
│   │   ├── social/index.js
│   │   ├── live/index.js
│   │   ├── messaging/index.js
│   │   ├── media/index.js
│   │   ├── commerce/index.js
│   │   ├── notifications/index.js
│   │   ├── moderation/index.js
│   │   └── admin/index.js
│   └── shared/
│       ├── http.js               # response, request-body and upstream retry primitives
│       ├── security.js           # constant-time service-token and public-key helpers
│       └── service-registry.js   # canonical domain roles and gateway target registry
├── test/
│   └── feature-module-architecture.test.cjs
├── scripts/
│   └── check-feature-module-architecture.cjs
├── render.yaml
└── package.json
```

## Module ownership

| Module | Responsibility |
|---|---|
| identity | authenticated profile and wallet summary |
| social | public feed |
| live | LiveKit token delegation to the existing Supabase Edge Function |
| messaging | conversations, message history/sending, read receipts, inbox preferences, blocks |
| media | licensed music search, collections, downloads and usage reporting |
| commerce | coin packages and existing PayPal checkout delegation |
| notifications | authenticated user notifications |
| moderation | user reports and report history |
| admin | dashboard, moderation queue, account status and audit log |

Each module exports one handler through its `index.js`. The registry is the only place the HTTP runtime resolves a domain role to a feature handler. Unknown roles fail closed with a 404 response.

## Shared runtime responsibilities

- `server.js` owns HTTP server lifecycle, request IDs, CORS, service-to-service gateway routing, authenticated Supabase user context, and the shared request-scoped dependency context.
- `shared/http.js` owns bounded request-body reading, safe JSON parsing, response headers and retry policy.
- `shared/security.js` owns constant-time service-token comparison and public Supabase key validation.
- `shared/service-registry.js` owns the allowed domain roles and environment variable mapping.

Feature handlers receive an explicit request-scoped context. They do not read global environment configuration independently for authentication, and they continue using the caller's JWT for RLS-protected Supabase operations. Existing privileged provider actions remain delegated to their existing Edge Functions.

## Architectural constraints

1. Do not import one feature module's internal implementation from another feature.
2. Cross-feature operations must use a documented public module API or an explicit service/event contract.
3. Do not put service-role credentials, provider secrets, or database passwords in these modules or browser bundles.
4. Preserve existing public API paths and request/response contracts unless a separately reviewed API version change is approved.
5. Keep database migrations in the canonical TIKORA migration history. Feature ownership does not authorize independent migration histories.
6. Keep Render service definitions and existing service URLs unchanged during this code-only refactor.
7. Add a test for every new feature route and preserve the existing runtime regression suite.
8. Move a route's validation, application operation and repository access into dedicated internal files when that module's behavior grows; keep `index.js` as the public export.

## Verification

Run from `infrastructure/rebuild-v2`:

```bash
npm ci
npm run check:architecture
npm test
```

The architecture check verifies all nine gateway domain modules exist, are registered, export their handler, and that domain route implementations are not reintroduced into the HTTP bootstrap file. The Node test suite additionally verifies the registry and shared security exports.

## Deliberate non-changes

- No existing Render service was removed, renamed, consolidated or redeployed.
- No Supabase project, schema, migration, data or RLS policy was changed.
- No environment variable value or credential was changed.
- No payment, LiveKit, media or other external provider was reconfigured.
- No frontend feature flag was enabled.
- No production migration or release hook was executed.

This keeps the architecture refactor reversible and prevents a code-organization change from becoming an unreviewed production cutover.
