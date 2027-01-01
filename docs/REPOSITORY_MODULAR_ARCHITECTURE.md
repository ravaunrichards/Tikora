# TIKORA standalone repository — modular architecture

Scope: the entire standalone ravaunrichards/Tikora repository, not only infrastructure/rebuild-v2.

## Audited repository surfaces

The audited main tree contained 1,374 tracked entries, including:

| Boundary | Existing location | Ownership |
|---|---|---|
| Main web application | src/, root Vite configuration | React + TypeScript user-facing application |
| Administrator portal | administrator-portal/ | Separately built administrator app |
| Android | android-native/, Capacitor configuration | Native plugins and device capabilities |
| Companion workspaces | modules/* Git submodules | Separate repositories and release ownership |
| Supabase | supabase/functions/, supabase/migrations/ | Edge Functions, PostgreSQL, RLS and canonical migrations |
| API/runtime | infrastructure/rebuild-v2/, infrastructure/services/, services/ | Gateway, nine backend feature handlers, workers and Render manifests |
| Assets | assets/, public/, audio-library/, storage-library/ | Original and runtime product assets |
| Operations | scripts/, ops/, diagnostics consoles | Validation, environment checks and operational utilities |
| Delivery | .github/workflows/ | CI, Android, deployment and freshness workflows |
| QA | tests/ and feature-specific checks | Regression, contract and integration verification |

src/ contains 165 direct entries and src/App.tsx is about 592 KB. This frontend composition root is a significant modularity gap.

## Feature boundaries

The frontend route registry assigns all 66 existing screens to 14 feature boundaries: identity, social, creator, live, messaging, notifications, media, commerce, business, platform, safety, administration, learning and external-workspaces.

Each feature exposes a public entrypoint under src/modules/<feature>/index.ts. The application composition root imports feature components through these facades and derives its Screen type and registered screen list from src/modules/registry.ts. The registry records dependencies, screen ownership and all legacy component source locations.

## Integration and runtime boundaries

- Main web, administrator portal and Capacitor/Android remain separate applications.
- Shared frontend foundations remain in src/lib, src/types and the shared design-system layers; authentication, API and profile logic are not duplicated as part of this source-boundary refactor.
- The existing backend modular structure remains under infrastructure/rebuild-v2/src/modules with common HTTP/security/runtime primitives under src/shared.
- Supabase Edge Functions retain their existing per-function boundaries and _shared helpers. supabase/migrations remains the single canonical migration history.
- Render manifests, service definitions, environment examples, CI, Android workflows, secrets and provider configs retain their current locations and service ownership.
- Marketplace, MixWave, Tikora AI Centre, Tikora Remote, Tikora Studio, LenseWave and PixelWave remain independently versioned Git submodules. Their entrypoints are passed through src/modules/external-workspaces and stay lazy-loaded.

## Feature module rules

1. App.tsx is a composition root; feature components are imported from module public entrypoints, not directly from other feature implementation files.
2. Each screen has exactly one feature owner.
3. Cross-feature dependencies are declared in the registry and cycles are rejected by the architecture gate.
4. Shared concerns remain centralized; feature modules do not fork auth, API, profile, permissions or design-system implementations.
5. Existing routes, database contracts, RLS, user data, provider behavior and deployment topology remain unchanged by this boundary refactor.
6. Submodules keep independent repositories, histories, credentials and release pipelines.

## Current implementation status — important

This change introduces feature public facades, central route ownership and import boundaries, and begins physical implementation extraction with reusable UI components in their owning feature directories: identity Avatar, creator TikTokStyleCreateMark, Creator Studio effect/sticker catalogues, platform Brand and PageHeading, Messaging media-type resolution, Media effect-filter resolution and authenticated Tikora storage upload/signed-URL adapters, and LIVE room-policy/database-mapping modules. They are exported through their feature public APIs and no longer declared in the main app composition file. Most legacy component implementations remain in their existing src/*.tsx locations and are listed as compatibility sources in the registry. This is a safe first migration boundary, not a claim that every component has already been physically relocated into module-owned UI, application-service and data-access layers. The large App.tsx orchestration body also remains to be decomposed feature by feature with regression evidence.

No database migrations, live rows, RLS policies, provider credentials, Render service settings, domains or external repositories are changed by this frontend boundary refactor. It does not activate payment providers or production feature gates.

## Verification

Run npm run check:modular-architecture, npm run typecheck, npm test and npm run build. Existing prebuild feature checks and backend checks remain active.
