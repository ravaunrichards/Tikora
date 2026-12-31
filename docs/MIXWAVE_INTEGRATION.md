# MixWave integration in TIKORA

## Repository ownership

- Primary application: `ravaunrichards/MixWave`.
- TIKORA integration: `modules/MixWave` Git submodule pinned to a tested MixWave commit.
- Reference material only: `ravaunrichards/MixWave_Files`.
- Separate communications module: `ravaunrichards/MixWave_Chat`.

Do not copy the reference repository over the application or treat it as the app root.

## Runtime integration

TIKORA renders `src/MixWaveFeature.tsx`, which imports the shared `MixWaveWorkspace` from the submodule. The workspace is rendered in the same React tree and origin as TIKORA, so the host's already-authenticated session and canonical profile remain authoritative. No access token or refresh token is posted to a separate domain.

The integrated DJ workspace currently performs local audio loading and playback in the browser and includes the two/four-deck workspace, per-deck filter/echo controls, original FX presets, browser audio output selection where supported, local BPM estimation/tempo sync, IndexedDB-backed local music library, manual playlists, four-pad sampler and MixWave Chat direct/group text messaging, private direct/group media attachments, one-to-one voice/video calling and group voice/video call UI. The local library is stored on the current browser origin; it is not yet synchronized between the standalone MixWave origin and TIKORA. The integration does not create a new Supabase project, LiveKit project, auth flow or database schema. Existing TIKORA audio catalogue, media storage, auth and LiveKit services remain unchanged.

## Build requirements

The TIKORA `prebuild` script runs:

```sh
git submodule update --init --depth 1 -- modules/MixWave
```

This must run before Vite/TypeScript builds. GitHub Actions and Render deployments must be able to fetch the public MixWave repository. The submodule pointer is advanced only after a tested MixWave commit is available.

## Updating the shared module

1. Make and verify changes in the MixWave main repository.
2. Wait for MixWave type-check, unit tests and production build to pass.
3. Advance the TIKORA `modules/MixWave` gitlink to the verified MixWave commit.
4. Run TIKORA type-check, production build, responsive UI smoke tests and regression checks.
5. Confirm the deployed TIKORA feature loads and the canonical profile is displayed.

## Current boundaries

- Integrated identity and profile context are provided by TIKORA.
- Standalone MixWave uses the same TIKORA Supabase Auth project and credentials, but browser storage is origin-scoped; standalone and TIKORA sessions are not claimed to be automatically synchronized across origins.
- Local DJ playback is independent of chat, broadcast and cloud service availability.
- Native low-latency audio, advanced device routing, cloud library synchronization, LiveKit DJ broadcast, full Chat runtime verification and admin controls are not yet production-complete.
- Do not create MixWave-specific database migrations until a concrete cloud feature requires schema changes and its RLS/API design is reviewed.


## MixWave Chat identity and data contract

MixWave Chat remains a separate repository nested inside the MixWave repository. The TIKORA host passes its existing authenticated Supabase client and current user ID into the integrated workspace. Direct messages reuse `public.dm_messages`; group conversations reuse `dm_group_conversations`, `dm_group_conversation_members` and `dm_group_messages`. Group creation calls the existing protected `create_tikora_group_conversation` RPC. Existing RLS policies and Supabase Realtime remain authoritative. No second authentication provider, Supabase project, messaging schema or LiveKit project is created.

The current Chat implementation supports one-to-one and group text messaging, realtime updates, direct-message read receipts, private image/video/audio attachments, one-to-one voice/video calling and group voice/video call UI. Live multi-account/device tests, signed-URL expiry and revocation tests, a server-enforced Chat-specific attachment size limit, communities, moderation UI, end-to-end encryption and DJ broadcast chat remain incomplete or unverified.

## Direct device music access

The shared MixWave music browser supports permission-scoped, read-only folder browsing. In a supported desktop/mobile Chromium browser it uses the File System Access API; in the TIKORA Android app the host registers the native TikoraMusicLibrary Capacitor plugin and exposes it to the shared MixWave module.

Android folder selection uses the system Storage Access Framework. Only the selected folder receives a persisted read-only URI grant. The plugin enumerates audio files and reads basic metadata locally. When a user loads a track, MixWave obtains that one file through Capacitor's local file bridge and decodes it in the browser audio engine. The original file is never modified and no music file is uploaded.

The plugin is registered by scripts/prepare-android.mjs and must be included in every Android build. USB OTG and SD-card access depend on the connected device and its document provider. Browser folder permissions may need to be renewed after a removable drive is disconnected. iOS native folder browsing is not included in this change; iOS users retain individual-file selection through the system file picker.

The TIKORA host exposes the plugin only when Capacitor reports the Android platform. The standalone MixWave build remains independent of Capacitor and uses the browser folder API where supported.
