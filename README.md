# Tikora

A mobile-first social video and live-streaming platform foundation inspired by the product flows documented in the separate reference repositories.

## Product surfaces

- Home feed and creator discovery
- Live directory and live-room viewer
- Live studio with title, audience, camera/audio mode controls and optional audio-only mode
- Co-host room layouts: fixed grid, fluid grid, side-by-side, spotlight, roundtable, panels and full-screen
- Live battles with team score, gift-based points and victory-lap state
- Virtual gifts with coin prices, wallet balance and gifter progression, including the supplied 1–50 badge artwork
- League rankings, rank fragments and creator profiles
- Local-first interactions that remain usable before backend credentials are configured

## Reference sources

- [Reference](https://github.com/ravaunrichards/Reference) — TikTok product-flow screenshots.
- [Temporary-Reference](https://github.com/ravaunrichards/Temporary-Reference) — grouped layouts, co-host/battle examples, gifts, badges, league and supporting artwork.

Reference repositories are read-only inputs to this project. They are not copied into or modified by Tikora.

## Stack

- React 19.3 + TypeScript
- Vite 8.4
- Supabase-ready schema and optional client configuration
- LiveKit-ready room connection adapter

Use Node.js 26 LTS (or a supported compatible Node release).

## Run locally

```bash
npm install
npm run dev
```

## Environment

Copy `.env.example` to `.env.local` and add the public Supabase URL/key when backend services are ready. LiveKit secrets must only be held by a trusted server or Supabase Edge Function; never place API secrets in browser variables.

## Current scope

The first build is a functional front-end foundation with locally persisted demo state. Live video, authentication, wallet settlement, payment processing, and cross-user realtime behavior require configured backend services and are not represented as live production features until those integrations are deployed and verified.
