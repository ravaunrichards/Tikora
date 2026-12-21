# TIKORA Phase 12 — Unified audio API and service integration

## Architecture

The supported request path is:

`AudioLibrary / product feature` → `audioCatalogRequest()` → authenticated `audio-catalog-api` → caller-JWT Supabase queries/RLS → `audio-asset-access` → private `tikora-audio` Storage.

- `src/lib/audio-assets.ts` is the shared frontend boundary for catalogue, preferences and signed access.
- `src/AudioLibrary.tsx` reuses that boundary; it does not implement a second catalogue API client.
- Preferred notification/message/call/gift cues use the same catalogue and preference endpoints and the same signed-access endpoint.
- Optional playback fails closed and returns `false`; notification, messaging, call and gifting flows must continue if audio is unavailable.
- Asset UUIDs are passed unchanged across catalogue metadata, preference, access and storage audit operations.
- User preferences are scoped by the authenticated JWT. The client does not submit a user ID to the backend preference mutation.
- Private storage paths and service-role credentials are never exposed to frontend callers.

## Network integration test

Run against a deployed disposable/test Supabase project containing the Phase 3, 9 and 10 migrations and deployed `audio-catalog-api` and `audio-asset-access` functions. The supplied test asset must be a genuinely acquired recording that has passed technical verification and licence review.

Required environment variables:

- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `TIKORA_AUDIO_TEST_ACCESS_TOKEN` — short-lived access token for a normal authenticated test user; never commit it.
- `TIKORA_AUDIO_TEST_ASSET_ID` — UUID of the verified test recording.

Run `npm run test:audio-integration`. The script verifies authentication, catalogue categories, per-user preferences, verified asset metadata, signed URL issuance, an actual private-storage byte fetch, content type, byte length and SHA-256 equality.

The test exits with code 2 when required test credentials/asset IDs are absent. Missing configuration is not a pass.

## Service integration boundary

Existing notification, messaging, live/video-call and virtual-gift business flows remain owners of their own delivery/session/gift behavior. They may request an optional category cue through `playPreferredAudio(category)`; they must not call Storage directly or create duplicate catalogue endpoints. Playback errors are deliberately isolated from the parent service. This phase does not alter LiveKit signaling, notification delivery, message persistence, call lifecycle, gift transactions or wallet balances.

## Verification status and limits

A source-level integration refactor and a runnable live network test are included. The live test has not been run here because no production-approved recording or short-lived test-user access token is available in this repository context. Do not report actual stored-audio end-to-end verification as passed until the live script completes successfully against the deployed test project. Deployments and production migrations are not performed by this phase's source commit.
