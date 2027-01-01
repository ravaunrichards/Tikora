# Tikora unified backend V2

Ten Render backend web services share one versioned runtime: one API gateway and nine domain services. A separate backend release runner also uses the same versioned directory for guarded releases. The React/Vite website remains a separate Render Static Site.

Request flow: browser -> API Gateway -> Identity / Social / Live / Messaging / Media / Commerce / Notifications / Moderation / Admin -> Supabase using the caller's JWT and RLS. Privileged provider operations continue through the existing Supabase Edge Functions.

The gateway exposes /v1/{service}/... and /v1/platform/status. It forwards the caller's bearer token, a request ID, and the server-only TIKORA_SERVICE_TOKEN. Domain services reject application requests without the trusted gateway token. Each domain request also verifies the caller's Supabase session and checks the existing `is_tikora_account_active` RPC before reading or changing application data; an unavailable account-status check fails closed. The shared Supabase anon key is public; the service-role key, LiveKit secret and PayPal credentials must never be placed in this runtime or in frontend variables.

Implemented routes:
- GET /v1/platform/status on the gateway.
- GET /v1/identity/me: verifies the Supabase session and returns the caller's profile and own wallet summary.
- GET /v1/social/feed: reads public posts under the caller's RLS policy.
- GET /v1/notifications: reads the caller's notifications under RLS.
- GET /v1/commerce/coin-packages: reads active coin packages.
- POST /v1/commerce/checkout/orders: delegates to the paypal-create-order Edge Function.\n- POST /v1/commerce/checkout/capture: delegates to paypal-capture-order.\n- POST /v1/commerce/paypal/public-config: delegates to paypal-public-config.\n- POST /v1/commerce/paypal/sandbox-wallet: delegates to paypal-sandbox-wallet.
- POST /v1/live/token: delegates to the livekit-token Edge Function.

Implemented messaging routes:
- GET /v1/messaging/conversations: RLS-filtered recent inbox conversations and unread counts.
- GET /v1/messaging/conversations/{peerId}/messages: one-to-one message history.
- POST /v1/messaging/messages: send text or an existing storage media path; Supabase RLS enforces sender, recipient, block and account rules.
- PATCH /v1/messaging/messages/{messageId}/read: recipient-only read receipt.
- GET and PATCH /v1/messaging/inbox/preferences: restore and save mute, pin, bubble and alert preferences through the existing RLS-protected table and validated RPC.
- GET /v1/messaging/blocks; POST and DELETE /v1/messaging/blocks/{peerId}: existing block/unblock RPCs.

Implemented moderation routes:
- POST /v1/moderation/reports: submit a safety report through the existing rate-limited report RPC.
- GET /v1/moderation/reports: reporter's own report history under RLS.

Implemented Admin Centre routes:
- GET /v1/admin/dashboard, /reports, /accounts?search=..., and /audit-log.
- PATCH /v1/admin/reports/{reportId}: update report status.
- PATCH /v1/admin/accounts/{userId}/status: ban or restore account through the existing admin-only RPCs. Authorization is enforced by Supabase RPCs and audit logging remains in the database.

Media upload and delivery continue to use the existing Supabase Storage buckets and Storage RLS policies; this service does not proxy private media or introduce a second storage provider.

Every user-facing backend service requires SERVICE_ROLE, SERVICE_NAME, TIKORA_SERVICE_TOKEN, SUPABASE_URL and SUPABASE_ANON_KEY. A normal domain service defaults to its single SERVICE_ROLE. A deliberately grouped runtime may set SERVICE_ROLES to a comma-separated allowlist drawn from identity, social, live, messaging, media, commerce, notifications, moderation and admin; the runtime rejects invalid, duplicate, or unlisted roles. The gateway overwrites the x-tikora-domain-role header with the route selected from the URL, and the grouped runtime dispatches only when that role is in SERVICE_ROLES. Never accept a client-provided role header as authoritative. The gateway additionally requires IDENTITY_SERVICE_URL, SOCIAL_SERVICE_URL, LIVE_SERVICE_URL, MESSAGING_SERVICE_URL, MEDIA_SERVICE_URL, COMMERCE_SERVICE_URL, NOTIFICATIONS_SERVICE_URL, MODERATION_SERVICE_URL and ADMIN_SERVICE_URL. Multiple role URLs may point to the same grouped runtime; gateway platform health checks probe each unique target once while reporting health for each logical role.

Operational endpoints: /health, /ready, /v1/service-info, /v1/capabilities. Run npm test for the built-in test suite.

## Client integration and rollout

The existing Inbox UI uses the V2 messaging routes for message sending, history, read receipts, conversation previews, inbox preferences, reporting and block/unblock only when both `VITE_TIKORA_API_URL` is configured and `VITE_TIKORA_API_ENABLED=true`. The existing Admin Centre uses V2 routes for its dashboard, account search/status, report queue and audit log under the same explicit opt-in. The feature flag defaults to false; without it, the current direct Supabase client/RPC paths remain in place even if a gateway URL is already configured. This prevents an accidental production cutover.

The API endpoints use the existing Supabase tables and RPC authorization. Do not enable the V2 URL for production users until the preview has passed authenticated browser-to-gateway tests and the provider/production capacity gates described above.

## Shared GameWave migration release (TIKORA-owned)

GameWave is an integrated TIKORA module and uses the existing TIKORA Supabase project, Auth tenant, and LiveKit project. Its SQL files under the GameWave repository are source modules only; never apply them to a second project or create a second migration history.

The canonical migration manifest is `supabase/migration-manifest.json`. GameWave room media grants are registered as TIKORA migration 231 (`20261228024000`, `231_GameWave_Room_Media_Permissions.sql`). The corresponding GameWave source module is `019_gamewave_room_media_permissions.sql`; it is a provenance copy and must not be independently applied.

For releases:
1. Merge and validate the canonical migration in TIKORA first. The full disposable-database reset must pass before production release.
2. The production TIKORA backend Render service watches this directory (`infrastructure/rebuild-v2`) and runs the guarded `scripts/render-supabase-release.mjs` hook only for the main-branch production service.
3. The hook materializes the authoritative manifest, dry-runs the Supabase CLI migration plan, applies only missing versions, verifies the final history, and deploys only functions listed in `supabase/functions/deploy-manifest.json`.
4. Verify both the Render deployment commit/status and the production Supabase migration version/table before merging dependent GameWave Edge Function changes.
5. GameWave's `gamewave-broadcast` and `gamewave-state` functions are source-controlled in `ravaunrichards/GameWave`; deploy them separately to the same TIKORA project after their source PR is merged. TIKORA's existing `livekit-token` function remains managed by this backend's allowlisted release hook.

Never place service-role keys, Supabase access tokens, LiveKit secrets, or any other credentials in this runbook, Git markers, frontend configuration, or CI logs. Do not apply GameWave source migration files directly.



### Render database connection requirement

Render cannot reach this project's direct Supabase database host over IPv6. The production release runner accepts the canonical `SUPABASE_DB_POOLER_URL` or the existing `SUPABASE_DB_POOLER_URL_SESSIONS_POOLER` alias and validates this project's IPv4-compatible **Session Pooler** connection string on port `5432` before any database or Edge Function deployment. Configure the URL on the Render `tikora-backend-v2-tgs5` service from Supabase Dashboard → Project Settings → Database → Connection string → Session pooler. Set the actual database password separately as the secret `SUPABASE_DB_PASSWORD`; this value safely overrides a stale password embedded in the URL and is percent-encoded by the release runner. Use the Session Pooler (not the transaction pooler or direct IPv6 host). The runner continues to use `SUPABASE_ACCESS_TOKEN` for its approved Edge Function deployment calls. Never commit or print the connection string or database password.

### GameWave permission release gate

The production backend checks `TIKORA_GAMEWAVE_MIGRATION_RELEASE_VERSION` (when configured) against the reviewed migration version `20261228024000` before the Supabase CLI is installed or any database/function deployment begins. This is a non-secret release guard, not a credential. It must never be set to an unreviewed migration number.
### GameWave media and room chat release requirements

The production backend preflight requires both canonical TIKORA migrations before deployment:
- `20261228024000 / 231_GameWave_Room_Media_Permissions.sql`
- `20261228035000 / 232_GameWave_Room_Chat_And_Moderation.sql`

Set the non-secret `TIKORA_GAMEWAVE_MIGRATION_RELEASE_VERSION` to the latest required version (`20261228035000`) only after both migrations have passed the complete CI migration reset and security tests. The release script fails closed if either manifest entry is missing or mismatched.

### Nightstream release scope

Nightstream migrations 246–249 and five Edge Functions are additive to the shared TIKORA Supabase project. The release hook applies every missing canonical manifest migration in sequence and deploys the allowlisted Nightstream functions. Production migration history now ends at 244; PROMOTE migrations 240–244 are already applied. A Nightstream release applies migrations 246–249 only. Nightstream reuses the existing TIKORA Auth session and LiveKit project. The owner super_admin bypasses the Nightstream 18+ gate at all times; every other user remains locked until a current trusted Yoti result and approved global jurisdiction policy are recorded. The provider credentials and legal approval are not configured, and no Nightstream production service is currently deployed.


## Hybrid runtime grouping (implementation in progress)

The runtime now supports an explicit `SERVICE_ROLES` allowlist for a grouped domain process. The first intended grouping is Community Runtime with `SERVICE_ROLE=community-runtime` and `SERVICE_ROLES=social,messaging,notifications,moderation`. In Render, the gateway's four corresponding role URL variables would point to the same existing Community Runtime URL. Do not apply those Render URL changes until the branch passes CI and authenticated preview tests.

The gateway overwrites `x-tikora-domain-role` for every forwarded request. The grouped process checks the role against its configured allowlist before entering any domain handler. The gateway health endpoint probes unique target URLs once but still reports each logical role separately.

This code change does not itself consolidate Render services. Keep all existing services running until a reviewed cutover and rollback plan are approved. Live, Media, Identity, Commerce, Admin, API Gateway, and the backend release runner remain separate in the initial target, for eight total V2 backend/release services.

## Backend feature-module architecture

The API runtime dispatches its nine domain roles through feature-owned modules under `src/modules/`. Shared HTTP, security and service-registry primitives live under `src/shared/`; `src/server.js` remains responsible for HTTP lifecycle, gateway routing and authenticated request context. See [FEATURE_MODULE_ARCHITECTURE.md](FEATURE_MODULE_ARCHITECTURE.md) for module ownership, architectural constraints and verification commands. Run `npm run check:architecture` and `npm test` from this directory.
