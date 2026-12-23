# Enterprise Autonomous Diagnostics — Initial Production Foundation

## What this change adds

This change extends the existing Admin Centre diagnostics instead of creating a second admin system.

- A service-side diagnostic runner for Supabase database access, LiveKit control-plane access, LIVE-room/provider consistency and Render API/configured health checks.
- Durable diagnostic runs, per-check evidence, incident fingerprints, repair-plan proposals and repair audit events.
- Privacy-filtered Go Live lifecycle telemetry, correlated by one browser-generated attempt ID and the persisted Tikora room ID.
- A Super Admin-only dashboard API. User-side LIVE telemetry is accepted only from an authenticated Tikora session and only for an allowlisted event vocabulary.
- A strict repair boundary: this first release records evidence and proposes a repair plan; it does not restart services, rotate credentials, modify production rows, execute DDL or perform rollback.

## Existing architecture reused

- GitHub Actions remains the CI/test authority.
- Render's existing service API key remains in the backend Edge Function environment; service URLs and health-check paths are read from Render's API response rather than guessed.
- Supabase Edge Functions authenticate the caller. Server-side records are written with the existing service-role key.
- The existing System Health and Diagnostics Admin Centre tab is the presentation surface.
- LiveKit's RoomServiceClient is used only for control-plane inventory. Browser WebSocket connection and media publishing are recorded separately from the browser.

## Check semantics

- passed: an attempted check returned the expected result.
- warning: the provider is reachable but needs operator review, or drift has persisted beyond its configured grace period. A missing LiveKit room inside the five-minute host reconnect window is recorded as evidence but does not open an incident.
- failed: a tested operation returned a failure.
- not_tested: the check could not run because its prerequisite was unavailable.

A successful LiveKit room inventory check does not mean a publisher connected, published media, or was visible to subscribers. The browser telemetry is required to distinguish those stages.

## LIVE lifecycle telemetry

Events use a random client attempt UUID and optional Tikora live_rooms.id; no access token, API key, API secret, raw SDP, media payload, camera frame, microphone audio, room display title or free-form exception stack is stored.

The first event vocabulary covers attempt start, authenticated user, database room creation, token request/response, LiveKit connect, camera/microphone publish, room activation, reconnect, browser visibility and client disconnect. The Edge Function whitelists event keys and detail fields and rate-limits each attempt.

## Incident and repair-plan safety

Incidents are grouped by component/check fingerprint. A passing run can mark a corresponding open incident as recovered, but records that no infrastructure or data repair was executed.

Repair plans are proposals only. They are marked requires_approval=true, approval_status=pending and execution_status=not_implemented. A separate repair event ledger records plan creation and will provide an immutable trail for future approval/execution/rollback events. There is deliberately no generic shell, SQL, Render restart, deployment rollback, secret-rotation or arbitrary code-execution endpoint.

Before execution is added, every action must have:
1. A typed allowlisted operation and exact resource scope.
2. A before-state snapshot and verified backup where appropriate.
3. Explicit risk classification and approval policy.
4. Idempotency key and concurrency guard.
5. An action-specific rollback/compensation.
6. A post-action test and an immutable audit event.

## Current verification boundary

This PR's CI validates the schema, API authorization contract, event allowlist, source wiring, migration ordering and normal repository tests. Production browser-media behavior still requires a real signed-in browser test with a host and a separate viewer. The diagnostic runner never claims otherwise.


## Verified production baseline — 22 December 2026

The connected LiveKit project logs for three recent production Go Live attempts showed:
- token endpoint requests returned HTTP 200;
- the participant joined the LiveKit room using WebRTC/UDP;
- camera and microphone tracks were successfully published;
- the participant then left with LiveKit reason `CLIENT_INITIATED`;
- the room later closed because no participants remained.

These observations rule out a universal token-endpoint, server API authentication, or camera/microphone publishing failure for those three attempts. They do **not** identify the browser action that initiated the disconnect. The added client lifecycle events are intended to correlate the next attempt with Go Live stage, route/session resets, page visibility and the app's explicit disconnect methods. Until that evidence is captured from a reproduced production attempt, the root cause remains open.

The active Render unified full-stack/backend/frontend services track `feat/tikora-three-unified-services`; the separate `tikora-main` static site tracks `main`. The deployed unified-services commit inspected during this investigation had the same Git tree and identical hashes for the core LIVE and diagnostics files as the inspected `main` commit. The deployment workflow deliberately skips independent branches, so branch alignment must be reviewed separately before any future main-only deployment is described as a deployment of every Render service.

The repository contains `audio-asset-access` and `audio-catalog-api`, but the production Supabase function inventory did not list them. Supabase function logs recorded `OPTIONS 404` for `audio-catalog-api`; the branch adds both functions to the function deploy manifest and makes CI enforce complete manifest coverage. This is an integration/deployment gap, separate from the LiveKit disconnect investigation.


## Scheduled diagnostics

A separate GitHub Actions workflow can run the read-only diagnostic runner every 15 minutes. It is **disabled by default** until an operator explicitly enables it.

To enable it, configure the same high-entropy value as `TIKORA_DIAGNOSTICS_CRON_TOKEN` in:
- Supabase Edge Function secrets for the Tikora project; and
- GitHub repository Actions secrets.

Then set the repository Actions variable `TIKORA_DIAGNOSTICS_SCHEDULED_ENABLED=true`. The workflow also supports a manual `workflow_dispatch` run for validation.

The scheduled caller has permission only to start a diagnostic run. It cannot request incident/event history, change settings, or execute repairs. User-initiated LIVE telemetry and Super Admin dashboard actions still validate their caller JWT with Supabase Auth inside the handler. Never commit the scheduled token or place it in a frontend environment variable.
