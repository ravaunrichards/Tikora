# TIKORA

TIKORA is an original social video and creator platform project. This repository contains the web client, provider integration package, Supabase migrations, CI workflows, and feature-module directories.

## Repository status

This is an active implementation, not a production-complete TikTok equivalent. Consult [the execution ledger](docs/EXECUTION_STATUS.md) and [the repository audit](docs/REPOSITORY_AUDIT.md) for implemented capabilities, known gaps, and verification evidence.

## Requirements

- Node.js 22 or later
- npm 10 or later
- A dedicated Supabase project for TIKORA
- Optional server-side LiveKit and payment-provider credentials for the features that use them

Never reuse the separate Minglora Supabase project or credentials. Never put server secrets in browser code or commit real credentials.

## Install and run

```bash
npm install
cp apps/web/.env.example apps/web/.env.local
# Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in apps/web/.env.local
npm run dev
```

## Workspace commands

```bash
npm run typecheck
npm run typecheck:providers
npm run build
npm run check
npm run check:migrations
npm run audit:placeholders
```

## Database

Review and apply SQL files in `database/migrations/` in lexical filename order to a dedicated TIKORA Supabase project. Read each migration before applying it. Do not apply these migrations to another product's database.

## LIVE implementation

The browser LIVE panel can start and end a broadcast, connect to LiveKit, and manage co-host invitations. Co-host supports independent host tiles in two-, three-, and four-host layouts, including 1v1 and 2v2 arrangements. For 2v2, the host assigns one co-host to Team A and two to Team B; the room orders tiles by team. Audio-only mode disables camera publishing; Gaming mode exposes screen sharing. LIVE chat is stored per session and delivered through Supabase Realtime with visibility and block checks. The notification center surfaces follows, likes, comments, messages, co-host invitations and new LIVE sessions. Users can also save public posts and review them in a Saved posts collection.

Deploy the Edge Functions with `bash backend/edge-functions/deploy.sh` after linking a dedicated TIKORA Supabase project and setting `LIVEKIT_URL`, `LIVEKIT_API_KEY`, and `LIVEKIT_API_SECRET`. See [the Edge Function guide](supabase/functions/README.md) and [co-host design](documentation/features/live-cohost.md).

This implementation is code-complete for the initial browser workflow only after external credentials and a two-device test pass. It is not yet production-verified. Native mobile clients, media recording/transcoding, token refresh/reconnect, advanced moderation overlays, and the admin console remain outstanding.

## Current implementation

The current web client includes Supabase email OTP authentication, profiles, text/photo/video publishing, public and Following feeds, likes, comments, and follow controls. Provider packages and database migrations include foundations for LiveKit LIVE and PayPal.

LIVE co-host (multiple independent hosts on one screen) is a separate capability from multi-guest. Neither should be described as complete until invitations, role enforcement, layouts, room orchestration, moderation, reconnection, and end-to-end tests are implemented.

## Project principles

- Preserve working functionality and use additive, reviewed migrations.
- Every feature must include implementation, validation, authorization, tests, and documentation.
- Keep external integrations behind server-side boundaries.
- Record verification honestly; do not mark a feature complete because a directory or placeholder exists.
- Do not remove a placeholder until the corresponding real implementation is committed.
