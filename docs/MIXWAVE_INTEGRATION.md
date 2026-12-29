# MixWave integration in TIKORA

## Repository ownership

- Primary application: `ravaunrichards/MixWave`.
- TIKORA integration: `modules/MixWave` Git submodule pinned to a tested MixWave commit.
- Reference material only: `ravaunrichards/MixWave_Files`.
- Separate communications module: `ravaunrichards/MixWave_Chat`.

Do not copy the reference repository over the application or treat it as the app root.

## Runtime integration

TIKORA renders `src/MixWaveFeature.tsx`, which imports the shared `MixWaveWorkspace` from the submodule. The workspace is rendered in the same React tree and origin as TIKORA, so the host's already-authenticated session and canonical profile remain authoritative. No access token or refresh token is posted to a separate domain.

The integrated DJ workspace currently performs local audio loading and playback in the browser and includes the two/four-deck workspace, per-deck filter/echo controls, original FX presets, browser audio output selection where supported, local BPM estimation/tempo sync, IndexedDB-backed local music library, manual playlists and four-pad sampler. The local library is stored on the current browser origin; it is not yet synchronized between the standalone MixWave origin and TIKORA. The integration does not create a new Supabase project, LiveKit project, auth flow or database schema. Existing TIKORA audio catalogue, media storage, auth and LiveKit services remain unchanged.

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
- Native low-latency audio, device routing, cloud library synchronization, LiveKit broadcast, MixWave Chat and admin controls are not yet production-complete.
- Do not create MixWave-specific database migrations until a concrete cloud feature requires schema changes and its RLS/API design is reviewed.
