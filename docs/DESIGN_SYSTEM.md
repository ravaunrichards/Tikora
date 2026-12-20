# Tikora UI/UX Design System

## Purpose

This document defines the shared visual and interaction foundation for Tikora's responsive web app and Capacitor-based Android/iOS application. It is an extension layer for the existing interface, not a replacement of established feature screens.

## Brand direction

Tikora's existing identity uses a confident dark canvas, vivid rose/violet energy, cyan interaction accents and warm gold for value and rewards. The visual language is creator-first, expressive and premium while keeping controls readable and navigation predictable.

- Primary brand accent: rose `#ff4d86`
- Secondary brand accent: violet `#9c75ff`
- Interactive highlight: cyan `#4ad5df`
- Reward/value accent: gold `#f6c86a`
- Display and body type: Inter with system sans-serif fallbacks

## Token layers

`src/design-system.css` defines the `--tk-*` semantic tokens and compatibility aliases used by existing screen CSS.

- Colour: brand accents, primary/secondary/muted text, canvas/raised/elevated surfaces, borders and focus ring.
- Spacing: 4, 8, 12, 16, 20, 24, 32 and 40 pixel steps.
- Shape: 8, 12, 18 and 24 pixel radii.
- Motion: fast and standard durations with a shared easing curve.
- Typography: body and display font stacks.
- Layout: shared content-width constraint and responsive safe-area rules.

Prefer semantic tokens over new one-off hard-coded colours or spacing values when extending a screen. Existing feature-specific colours may remain where they carry meaning (LIVE, payment, moderation or reward status).

## Appearance modes

The established Wallpaper & Home Screen preference remains the source of truth and persists the selected theme and layout. `applyTikoraSavedAppearance()` applies `data-tikora-theme` to the document root.

- Dark: default high-contrast Tikora appearance.
- Light: light canvas and surfaces with dark readable text.
- AMOLED: black canvas and low-light surfaces.

Do not add a second theme state or a competing preference store. New screens must use semantic tokens so they follow the saved appearance.

## Shared interface patterns

Reusable utility classes are available for page width, vertical stacks, flexible clusters, surfaces, muted copy, eyebrow labels, controls, and empty/error/success feedback:

- `.tk-page`, `.tk-stack`, `.tk-cluster`
- `.tk-surface`, `.tk-muted`, `.tk-eyebrow`
- `.tk-control`, `.tk-empty`, `.tk-error`, `.tk-success`

Keep feature-specific components in their existing modules until there is a concrete reuse case. Do not move working business logic merely to centralize styling.

## Navigation and responsive behaviour

The existing desktop sidebar, top bar, mobile bottom navigation, feature directory, and role-gated Admin Centre remain authoritative. Preserve their route registry and current handlers.

- Keep content containers fluid with a bounded desktop maximum width.
- Preserve the 320px minimum viewport support.
- Apply safe-area insets to mobile content and bottom navigation.
- Keep touch controls comfortably tappable on mobile.
- Avoid horizontal overflow in cards, feeds, LIVE stages, tables and admin panels.

## Accessibility and interaction

- Every actionable control must have an accessible name and a real handler.
- Preserve visible keyboard focus.
- Use semantic buttons/links and labelled form fields.
- Provide visible loading, empty, success and error feedback for asynchronous operations.
- Respect `prefers-reduced-motion`.
- Do not communicate status by colour alone.
- Confirm destructive actions and keep recovery paths visible.

## Existing feature coverage

The current application already contains feature screens/components for Home, For You, Friends/Discover, LIVE, gifts, rankings, inbox, profiles, Creator Studio, notifications, Fan Club, wallet recharge, business tools, verification, monetization, and Admin Centre. Phase 3 should improve consistency and complete verified gaps in those screens, not recreate their functionality in a parallel UI.

## Validation

Run:

```sh
npm run check:design-system
npm run check:navigation-availability
npm run check:screen-visibility
npm run check:screen-rendering
npm run typecheck
npm run build
npm test
```

The design-system check verifies stylesheet integration, semantic tokens, existing appearance-mode integration, keyboard focus, reduced motion, mobile safe areas and preservation of responsive navigation. It does not claim that every screen has been visually audited at every viewport; that requires rendered browser/device QA.


## Automated regression gate

The shared design-system regression check is registered as `npm run check:design-system` and runs in the GitHub Actions CI workflow. It validates the actual `WallpaperHomeScreen` persisted theme implementation and the startup integration in `App.tsx`, along with token coverage, responsive navigation preservation, focus visibility, reduced motion and mobile safe-area rules. A passing static check does not replace rendered browser and native-device accessibility review.


## Phase 3 screen inventory and verified gaps

The application route registry and existing screen renderers were inspected before making UI changes.

| Area | Existing implementation found | Phase 3 treatment |
|---|---|---|
| Home | Home feed, For You/Following selector, event countdowns, creator rankings and LIVE entry points | Retain existing data and handlers; apply shared semantic tokens |
| For You | Separate recommendations screen with All/Videos filters and empty state | Retain existing screen and filters |
| Following and Friends | Home feed Following tab; Friends screen with Friends, Followers, Following, Discover people and Blocked tabs | Retain existing state and relationship handlers |
| Explore | Creator discovery through Friends/Discover and creator search/categories | Retain existing discovery route |
| Profiles | Own profile and opened public creator profiles | Retain existing profile components and data path |
| Business profiles | Business account onboarding and Business Suite | Existing business account tools; no separate verified public business-profile route found |
| Publishing | Post creation, media upload, visibility, comments, voice comments and creator media tools | Retain existing publishing flows |
| Messaging and notifications | Inbox, preferences, calls, notifications and activity centre | Retain existing routes and handlers |
| LIVE and co-host | LIVE studio, room, independent co-host arrangements, Multi-Guest, chat, gifts and battles | Retain existing LIVE/LiveKit implementation |
| Wallet and gifts | Wallet top-up, PayPal checkout, gift gallery, LIVE gifting and creator earnings | Retain existing server-backed commerce flows |
| Creator Studio | Studio dashboard, tools, media library and LIVE entry points | Retain existing studio screen |
| Fan Clubs, verification and LIVE PRO | Fan Club workspace, verification requests/admin, LIVE PRO badge administration | Retain existing feature modules |
| Admin Centre | Role-gated Admin Centre and provider-specific admin controls | Retain existing role-gated routes |
| Marketplace | No marketplace route, product catalogue table, seller inventory contract or marketplace checkout API was found in the inspected application route registry or typed database schema | **Not implemented as a functional marketplace.** A decorative catalogue or fake checkout would violate the requirement that controls use real application functionality. Requires a separately approved data/API contract before a functional UI can be connected. |

### Accessibility and responsive changes in this phase

- The top-bar search entry is now a semantic button, so it is reachable and activatable by keyboard and assistive technology. Its existing navigation target is preserved.
- Shared CSS applies mobile safe-area spacing, 44px navigation targets, visible keyboard focus and reduced-motion behaviour.
- Existing responsive layouts already include breakpoints down to 390px and dedicated LIVE/creator/inbox adaptations; the new foundation does not replace them.
- Light appearance now maps the legacy surface aliases and adds shared surface, form, navigation, messaging, profile, Creator Studio, Fan Club, wallet and modal overrides. LIVE video stages intentionally remain dark for media contrast.

### Verification limits

Static regression checks can confirm that the theme preference integration, tokens, accessibility CSS and navigation registry remain present. They cannot prove visual fidelity or interaction success on every Android/iOS device, browser, screen reader or viewport. No screenshot-based visual QA, physical-device test or end-to-end marketplace transaction has been completed by this phase.

**Phase 3 status:** shared design-system foundation and targeted accessibility/light-theme improvements are implemented. The marketplace remains blocked by the absence of a verified marketplace backend contract, and rendered multi-device visual QA remains an outstanding completion gate.


## Phase 3 implementation refinement

The shared stylesheet now also exposes `--text`, `--surface` and `--border` aliases used by the Admin Centre and infrastructure control panels. Saved Light appearance includes explicit shell, desktop/mobile navigation, modal, feed-card, admin and common control overrides. Touch-first navigation targets and opt-in `.tk-enter` / `.tk-pulse` motion utilities are available; reduced-motion preferences disable animation.

The check script asserts these shared appearance and touch rules. This is a code-level regression gate, not a substitute for rendered screenshot/device testing.
