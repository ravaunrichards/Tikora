# TIKORA Web

React + TypeScript + Vite web application foundation.

## Run locally

1. Use Node.js 22 or later.
2. Create a dedicated Supabase project for TIKORA (do not reuse Minglora).
3. Copy `.env.example` to `.env.local` and set the Supabase project URL and publishable key.
4. Run `npm install`.
5. Run `npm run dev`.

## Implemented in this phase

- Responsive TIKORA web application shell.
- Supabase email one-time-link sign-in and sign-out.
- Session restoration and auth-state subscription.
- Initial LIVE mode selection UI for video + audio, audio-only and gaming.
- Explicit disconnected state until the LIVE API and media clients are implemented.

## Not yet implemented

Feed retrieval, profile persistence, follow graph, content upload/playback, messaging, realtime chat, LIVE session creation, LiveKit browser publishing/subscribing, co-host invitations, multi-guest invitations, gift ledger, payments, moderation workflows and admin console. The LIVE mode cards are a selection preview, not a broadcast launcher.
