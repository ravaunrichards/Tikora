# GameWave integration into TIKORA

GameWave is a first-party feature inside TIKORA, not a separate user-facing app. Its source is maintained in `ravaunrichards/GameWave` and embedded by TIKORA under `src/gamewave/`, exposed through `src/GameWaveFeature.tsx` and the main app navigation. The standalone repository/site is a development and verification surface only; TIKORA is the product entry point.

## Shared runtime dependencies

- The host TIKORA application supplies its existing `supabase` singleton to `bindTikoraSupabaseClient()` before the GameWave React tree renders.
- This shares TIKORA authentication, refresh, storage and project context. Integrated mode does not create a second Supabase client.
- Browser GameWave code never receives a service-role key or LiveKit API secret.
- The broadcast Edge Function reads the existing TIKORA `LIVEKIT_URL`, `LIVEKIT_API_KEY`, and `LIVEKIT_API_SECRET` from server-side secrets.
- `VITE_GAMEWAVE_MODE=tikora` is set in TIKORA's environment template; GameWave standalone development can use `VITE_GAMEWAVE_MODE=standalone`.

## Database deployment modes

- Standalone GameWave uses its 18 numbered source modules `001_gamewave_*.sql` through `018_gamewave_*.sql`, mapped by GameWave's source manifest to the exact applied standalone Supabase version IDs.
- Integrated TIKORA uses one global migration manifest. TIKORA global migrations 187–189 belong to Academy; the latest Academy native version is `20261225053356`. GameWave SQL is imported byte-for-byte as global migrations 190–207, and TIKORA GameWave Admin Centre controls use global migration 208. Do not create a second GameWave ledger or reuse 001–018 at TIKORA root. Standalone GameWave native migration versions remain unchanged.
- Future GameWave schema changes are authored once as a new numbered GameWave source file and imported at the next free TIKORA global migration sequence.

## Current integration surfaces

- Navigation and route: `GameWave` app screen entry in `src/App.tsx`.
- Go LIVE: the former `Game livestream` format is renamed **GameWave LIVE** and launches the embedded GameWave feature for gameplay streaming.
- Host boundary: `src/GameWaveFeature.tsx`.
- Feature source: `src/gamewave/`.
- Scoped styles: `src/gamewave/styles.css`.
- SQL map/provenance: `docs/GAMEWAVE_MIGRATION_INTEGRATION.md`.
- Integrated Edge Functions: `supabase/functions/gamewave-state/` and `supabase/functions/gamewave-broadcast/`.

## External verification still required

Placeholder environment values remain until the TIKORA deployment uses its existing secrets and public Supabase configuration. Real two-client multiplayer and LiveKit publication/subscription, physical controller/browser matrix, native Android/iOS hardware, accessibility/performance, production smoke tests and rollback rehearsal are required before production sign-off.
