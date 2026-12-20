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
