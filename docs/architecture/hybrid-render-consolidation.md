# TIKORA Hybrid Render Architecture

**Status:** Implementation branch in progress; production routing remains unchanged.  
**Branch:** `architecture/hybrid-render-consolidation`  
**Production changes:** None made by this ADR.

## Decision

TIKORA will use a hybrid architecture: independently maintained product modules and repositories, shared platform infrastructure where appropriate, and a smaller number of carefully grouped Render runtimes. Do not create additional Render services for this initiative.

## Hard constraints

- Do not delete, suspend, rename, or replace existing Render services.
- Do not delete, merge, or make repositories public.
- Do not overwrite production environment variables or expose secret values.
- Do not run production database migrations or change Supabase/LiveKit/PayPal credentials as part of hosting consolidation.
- Preserve standalone product entry points and the ability to develop/deploy modules independently.
- Preserve TIKORA SSO, shared profiles, authorization, RLS, audit logging, and current feature flags.
- No production cutover until tests, health checks, authenticated end-to-end tests, and rollback steps are documented and pass.

## Read-only Render inventory

Workspace: `My Workspace` (`tea-db2o44nlk1mc738421q0`).

- 23 Render services found: 10 Static Sites and 13 Web Services.
- All 23 were reported as `not_suspended`.
- The 11 services below share `ravaunrichards/Tikora`, branch `main`, and root directory `infrastructure/rebuild-v2`:
  - `tikora-backend-v2-tgs5` (release runner)
  - `tikora-api-gateway-v2-qec5`
  - `tikora-identity-v2-qec5`
  - `tikora-social-v2-qec5`
  - `tikora-live-v2-qec5`
  - `tikora-messaging-v2-qec5`
  - `tikora-media-v2-qec5`
  - `tikora-commerce-v2-qec5`
  - `tikora-notifications-v2-qec5`
  - `tikora-moderation-v2-qec5`
  - `tikora-admin-v2-qec5`
- The latest deployment was checked for each of those 11 services; each reported `live` on commit `6d62cf3471da9a1a419e2c4307ebc1f9feb71d59`.
- The current frontend and separate product services were left unchanged.
- No environment variable values were retrieved or printed.

## Existing runtime design

The current `infrastructure/rebuild-v2` package has one Node runtime and one `src/server.js` entry point. It selects one role per process using `SERVICE_ROLE`. The API gateway routes to nine domain roles using role-specific service URLs. The README describes this as one gateway plus nine domain services, with a separate backend/release runner also deployed from the same directory.

This means the Render service count is not caused by nine different codebases: these role-specific deployments currently run the same runtime with different configuration. However, they still have distinct process boundaries and independent health checks. Combining them requires a deliberate code/configuration change; changing their Render URLs alone would break routing.

## Proposed target grouping (candidate, not yet applied)

Keep these security and operational boundaries:

1. **API Gateway** — public API entry point and routing.
2. **Identity** — authentication/session and profile-facing domain routes.
3. **Admin** — privileged administration routes kept isolated.
4. **Commerce** — payment and wallet-related routes kept isolated.
5. **Community Runtime** — social, messaging, notifications, and moderation roles, with per-role route dispatch and authorization preserved.
6. **Live Runtime** — LiveKit token and webhook routes, with LiveKit credentials restricted to this runtime.
7. **Media Runtime** — licensed-media routes, with licensed-provider credentials restricted to this runtime.
8. **Backend Release Runner** — guarded Supabase migration/function release workflow; not exposed as a user-facing domain service.

This is a candidate reduction from 11 Render services for the V2 backend/release stack to 8 by grouping only Social, Messaging, Notifications, and Moderation into one allowlisted Community Runtime. Live and Media remain separate because they have different provider credentials and operational risk. It is not permission to remove any current service. The existing Render services can be retained while code and configuration are prepared and validated. No other standalone product service is included in this consolidation proposal.

## Required implementation work before any cutover

1. Add explicit multi-role dispatch to the runtime, using a gateway-overwritten role header and a per-runtime `SERVICE_ROLES` allowlist. Never trust a client-supplied role header.
2. Preserve the current per-role route surface and capability responses.
3. Preserve Supabase JWT validation, account-active checks, RLS, trusted gateway token validation, request IDs, rate/size limits, and fail-closed behavior.
4. Keep service secrets and provider credentials scoped to the smallest required runtime. Do not copy secrets into Git or expose them in logs.
5. Add unit/integration tests for every role and every existing route, including negative authorization tests.
6. Add a configuration validator that fails closed when a gateway target or role mapping is missing.
7. Test the grouped runtime on the architecture branch and in CI without changing production service configuration.
8. Compare the current and grouped runtime responses and verify authenticated browser-to-gateway workflows.
9. Prepare an explicit rollback procedure that restores the current per-role URLs/configuration.
10. Only after all gates pass, present the exact proposed Render configuration changes for review before applying them.

## Non-V2 services

The remaining 12 services are not part of the V2 backend grouping. They include standalone product frontends and other product-specific services (including MixWave, GameWave, MeetWave, Academy, Network, Recharge, Administrator, SystemCare, Lead Broadcast, and the LiveKit test console). Preserve their separate repositories and entry points. Evaluate frontend bundling separately only if a product is already integrated and its standalone deployment is not required.

## Rollback

Keep the current 11-service configuration intact until a reviewed cutover. If any grouped-runtime test or production health check fails, restore the gateway's prior per-role service URLs and route traffic back to the existing role-specific services. Do not delete or suspend old services as part of rollback.

## Audit caveats

This inventory confirms Render configuration and latest deployment states, not end-to-end application health. A Render deployment marked `live` does not prove every API route, authentication flow, payment workflow, live token flow, or user-facing feature works. Those require separate authenticated tests.
