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
```

## Database

Review and apply SQL files in `database/migrations/` in lexical filename order to a dedicated TIKORA Supabase project. Read each migration before applying it. Do not apply these migrations to another product's database.

## Current implementation

The current web client includes Supabase email OTP authentication, profiles, text/photo/video publishing, public and Following feeds, likes, comments, and follow controls. Provider packages and database migrations include foundations for LiveKit LIVE and PayPal.

LIVE co-host (multiple independent hosts on one screen) is a separate capability from multi-guest. Neither should be described as complete until invitations, role enforcement, layouts, room orchestration, moderation, reconnection, and end-to-end tests are implemented.

## Project principles

- Preserve working functionality and use additive, reviewed migrations.
- Every feature must include implementation, validation, authorization, tests, and documentation.
- Keep external integrations behind server-side boundaries.
- Record verification honestly; do not mark a feature complete because a directory or placeholder exists.
- Do not remove a placeholder until the corresponding real implementation is committed.
