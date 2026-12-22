# Tikora — Shared Provider and Feature Isolation Contract

**Status:** Implementation contract for provider reuse across multiple Tikora features.

## Goal

A provider is an infrastructure dependency, not the owner of a feature's business state. One provider account/project may serve several Tikora features, but each feature must retain independent authorization, resources, lifecycle, and failure handling.

## Current provider ownership

| Provider | Shared integration boundary | Feature use |
|---|---|---|
| Supabase | One typed browser client in `src/lib/supabase.ts`; authenticated Edge Functions and RLS on the server | Identity, database, Realtime, Storage, LIVE control data, MeetWave data, messaging, audio catalogue and platform services |
| LiveKit | Canonical server config/client factory in `supabase/functions/_shared/livekit.ts`; browser media client in `src/lib/livekit.ts` | Tikora LIVE, direct audio/video calls, MeetWave, recording and participant administration |
| PayPal | Shared server config and OAuth/webhook helpers in `supabase/functions/_shared/paypal.ts` | Wallet top-ups and supported checkout flows; sandbox and live credentials/endpoints remain separate |
| Render | Service-specific deployment configuration and environment scopes | Web hosting, API/gateway and supporting services; deployment identity is not a client-side provider credential |
| Audio/media assets | Supabase Storage and the audio asset/catalogue Edge Functions | Notifications, messaging, LIVE effects/gifts, previews and other media features |

## Required isolation rules

1. **One canonical configuration per provider project.** Read provider credentials from server-side secrets. Do not duplicate credentials into feature-specific environment names unless a genuinely separate provider project is intended.
2. **No provider secrets in browser bundles.** The client receives only public configuration or short-lived, narrowly scoped access tokens.
3. **Feature authorization stays feature-specific.** Every token or command must verify the caller and the target feature's membership/permissions. Sharing LiveKit credentials never grants a user access to another feature's room.
4. **Independent resource namespaces.** LIVE rooms, direct-call rooms and MeetWave rooms use their own database-owned IDs/names. MeetWave room names use the `meetwave-` prefix and a UUID-derived identifier. Never derive authorization from a client-supplied room name alone.
5. **Independent room/session lifecycle.** A LiveKit SDK client is created for the requested room/session. Do not use a single mutable global Room instance for unrelated features; disconnecting one feature must not disconnect another.
6. **No cross-feature role inheritance.** LIVE host/co-host/guest membership does not imply MeetWave host/co-host membership or direct-call participation. Each server route checks its own canonical membership records.
7. **Provider outages are isolated.** A PayPal failure must not stop LIVE; a LiveKit failure must not stop messaging or Supabase-backed browsing; a Render gateway failure must not disable the existing direct Edge Function route where the feature has a supported fallback.
8. **Idempotency and audit boundaries.** Payment, membership, room lifecycle, participant removal and administrative mutations retain their own idempotency keys, database constraints and audit records.
9. **Consistent endpoint and credential validation.** LiveKit WSS browser URLs and HTTPS server SDK URLs are derived from the same validated `LIVEKIT_URL`; credentials are rejected if missing or placeholders. LIVE and MeetWave use the shared helper.
10. **No silent provider switching.** Do not route a feature to a different provider project, environment, room or account as a fallback unless that behavior is explicit, authorized and observable.

## LiveKit sharing model

- The same LiveKit project can carry LIVE broadcasts, direct calls and MeetWave meetings.
- The shared module validates `LIVEKIT_URL`, `LIVEKIT_API_KEY` and `LIVEKIT_API_SECRET` together and exposes both the browser WSS endpoint and server HTTPS endpoint.
- Each feature still allocates and authorizes its own room. MeetWave room creation is UUID-scoped and prefixed; LIVE uses the room record in `live_rooms`; direct calls use the room attached to the authorized `tikora_calls` record.
- The token issuer signs a token only after checking the feature's own database membership and requested publishing permission.
- The shared `RoomServiceClient` factory creates a client from the canonical config; it does not share mutable room state between requests or features.

## Verification gates

CI must type-check the shared LiveKit module and run provider configuration and LIVE/MeetWave contract checks. Release verification must separately exercise:

- LiveKit token issuance for LIVE host, viewer, co-host/guest and direct-call participants.
- MeetWave create/join/leave/remove-participant flows with distinct `meetwave-` rooms.
- Two different feature rooms using the same LiveKit project without room or membership crossover.
- PayPal sandbox/live separation and webhook verification.
- Supabase session refresh, RLS and private Storage access.
- Failure isolation: disabling one provider must not disable unrelated provider-backed features.

A green static check is not proof of a live provider connection. Real provider tests require a valid user session and real configured provider credentials; report them separately as PASS, FAIL, or NOT TESTED.
