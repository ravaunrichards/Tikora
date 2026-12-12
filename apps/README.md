# TIKORA applications

This directory contains the user-facing application surfaces. Each app owns its platform UI and lifecycle; shared product contracts and backend policy remain in the repository's packages and database layers.

## Applications

- **web/** — primary browser application (React, TypeScript, Vite). Existing feed, publishing, messaging, discovery, notifications, saved-post and LIVE/co-host features are preserved.
- **android/** — native Android client foundation (Kotlin / Android Gradle Plugin).
- **iphone/** — native iOS client foundation (Swift / SwiftUI).
- **mobile/** — shared mobile-domain contracts and platform-neutral client utilities. It is not a substitute for the native Android/iOS applications.
- **creator-studio/** — creator-facing browser workspace, separately deployable from the consumer web app.

## Development boundaries

1. Keep authentication and authorization enforced by Supabase policies/server-side services; client checks are only UX.
2. Never embed service-role keys, payment secrets, LiveKit API secrets, or signing credentials in client bundles.
3. Treat uploaded media as untrusted. Validate MIME type, size, duration and processing state on trusted services.
4. Use server-issued short-lived LiveKit tokens. Clients must not mint tokens.
5. Keep platform permission prompts contextual and request only permissions needed for the selected action.
6. Follow store review, privacy disclosure, age-safety and accessibility requirements before release.

## Local development

The web app is managed from the repository root with `npm run dev`; see [web/README.md](web/README.md). Native projects have their own platform toolchains and build instructions in their directories. Creator Studio is a separate app package and is not included in the root npm workspaces yet.

## Delivery status

These files establish buildable project foundations and clear integration boundaries. They do not imply that app-store signing, production credentials, backend deployments, payment onboarding, or store publication have been completed.
