# TIKORA — Complete UI/UX Design System (Phase 13)

## Purpose and product principles

This specification defines the shared visual and interaction system for TIKORA on Android, iOS, responsive web, Creator Studio and Admin Centre. It extends the existing React 19 + TypeScript + Vite + Capacitor application and existing design foundations; it is not a replacement app or a second theme engine.

Product principles:
- Original TIKORA identity; do not copy TikTok logos, proprietary artwork, source code or branded layouts.
- One design language, adapted to the user's device, task and permission level.
- Feature-first interfaces: every visible action must navigate, submit, change state, or be clearly disabled with a reason.
- Preserve existing routes, Supabase contracts, wallet/coin package configuration, gift catalogue and animation assets, LiveKit flows, creator tools and Admin Centre permissions.
- Prefer progressive disclosure for advanced controls; keep primary actions obvious.
- Respect user theme, reduced-motion, text scaling, keyboard, screen-reader and touch preferences.

## Supported surfaces

| Surface | UX direction | Required adaptation |
|---|---|---|
| Android | Touch-first, edge-to-edge aware | Capacitor safe areas, Android back/navigation behaviour, 44–48px targets |
| iOS | Native-feeling touch interaction | Safe-area insets, keyboard-aware forms, accessible gestures and controls |
| Responsive website | Information-dense, keyboard friendly | Desktop sidebar/topbar, fluid content width, responsive grids |
| Creator Studio | Focused production workspace | Clear tool hierarchy, drafts/publishing states, analytics and media previews |
| Admin Centre | High-trust operations console | Role-scoped navigation, audit context, confirmation for consequential actions |

## Visual identity and tokens

Use the established semantic tokens in `src/design-system.css` as the source of truth:
- Brand accents: rose, violet, cyan and gold.
- Surfaces: canvas, raised, elevated and overlay.
- Text: primary, secondary and muted.
- Borders, focus ring, spacing scale, radii, motion timing, typography and content width.
- Appearance modes: dark, light and AMOLED. Keep the existing persisted preference key and `data-tikora-theme` contract; do not introduce a competing preference store.

New screens should consume semantic tokens rather than hard-coded colours. Existing legacy aliases remain supported during incremental migration.

## Navigation and information architecture

- Social app: discover/feed, LIVE, create, inbox, notifications, profile and feature directory.
- Creator Studio: overview, content, calendar, analytics, LIVE tools, audience/community, monetisation, earnings and settings.
- Admin Centre: overview, users, creators/businesses, moderation, LIVE operations, gifts, coins/wallet, verification, LIVE PRO, reports, audit logs, roles and system health.
- Mobile uses compact bottom navigation for the highest-frequency destinations; secondary tools live in an accessible feature directory.
- Desktop uses a persistent role-aware sidebar and contextual top bar.
- Never show navigation entries the current role cannot access. Direct route access must still be authorized server-side.

## Interaction and component rules

- Buttons have a clear verb and visible loading/disabled/success/error feedback.
- Links navigate to valid destinations; actions are buttons, not fake links.
- Forms label every field, explain validation, preserve safe user input on recoverable errors and announce submission results.
- Dialogs have an accessible name, focus management, Escape/back handling where safe, and an explicit close action.
- Destructive, financial, moderation and permission changes require clear confirmation and audit context.
- Icon-only controls require accessible names and visible focus.
- Touch targets should be at least 44 CSS px where practical.
- Use skeletons for predictable loading layouts, explicit empty states with a useful next action, and retryable error states.
- Never render fake metrics, fake success messages, placeholder functionality or dead-end controls.

Opt-in shared primitives are provided in `src/ui-ux-primitives.css`:
`tk-button`, `tk-icon-button`, `tk-field`, `tk-input`, `tk-select`, `tk-textarea`, `tk-dialog`, `tk-state`, `tk-skeleton`, `tk-empty-state` and `tk-page-heading`. Existing feature components are not automatically rewritten; migrate them screen by screen after verifying their real actions and data contracts.

## Motion and feedback

- Use short, purposeful transitions for navigation, state changes and feedback.
- Avoid motion that delays task completion or obscures live video, gifting or moderation controls.
- Honour `prefers-reduced-motion`; skeleton shimmer and transitions must reduce or stop.
- Do not animate large layout regions unnecessarily; prefer opacity and transform.

## Accessibility and responsive quality

- Semantic landmarks and heading order; descriptive labels and accessible names.
- Visible focus indicators, logical focus order, keyboard operation and screen-reader status announcements.
- Contrast must be checked for text, icons, badges and states in every theme.
- Support zoom/text scaling, narrow 320px viewports, landscape, safe areas, touch and pointer input.
- Do not communicate status by colour alone; pair status colour with text/icon.
- LIVE stages retain a dark video-first surface when required for media legibility, regardless of surrounding theme.

## Performance and resilience

- Lazy-load non-critical feature surfaces and heavy media/editor modules.
- Reserve image/video dimensions to reduce layout shift; use responsive media and appropriate poster/previews.
- Avoid expensive animation and unnecessary rerenders in feeds, LIVE and Admin tables.
- Every route must provide loading, empty, success and error states appropriate to its data lifecycle.
- A render boundary must provide a recoverable error surface without exposing secrets or sensitive diagnostics.

## Verification gates before release

1. `npm run typecheck`
2. `npm run check:design-system`
3. `npm run check:premium-experience`
4. `npm run check:navigation-availability`
5. `npm run check:screen-visibility`
6. `npm run check:screen-rendering`
7. `npm test`
8. `npm run build`
9. Manual Android and iOS checks on small and large screens, light/dark/AMOLED, keyboard/screen reader, reduced motion, offline/slow network and safe-area devices.
10. Role-based Admin Centre checks, Creator Studio workflows, wallet/gift flows, and LIVE/MeetWave interaction checks.

A check is PASS only when actually executed and its result is recorded. A source-level checklist is not proof of runtime behaviour. Do not merge or deploy until required CI, build, device and security checks pass and any failures are resolved.

## Scope exclusions

This phase establishes and documents shared UI/UX primitives and integration points. It does not claim that every legacy screen has been migrated or every control has been runtime-tested. It does not alter coin package values, financial rules, gift progression, user balances, credentials, database policies or production infrastructure.
