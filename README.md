# Tikora

A mobile-first social video and LIVE community built using the complete visual and feature reference collections held in two separate GitHub repositories.

## Complete reference coverage

Tikora indexes all **1,669 source assets** through its in-app Reference Vault: 519 permanent Reference screenshots and 1,150 Temporary-Reference files. The manifest stores each original repository path, category, file size and source URLs. Images load on demand from their original repositories; neither source repo is modified and the roughly 520.7 MB binary library is not duplicated in Tikora's Git history.

See [docs/REFERENCE_INVENTORY.md](docs/REFERENCE_INVENTORY.md) and [docs/REFERENCE_MAP.md](docs/REFERENCE_MAP.md).

## Product surfaces

- Home feed, creator discovery, creator profiles, comments, inbox and activity notifications.
- Creator Studio: effects and filters, sticker/GIF tray, Fan Club controls, Livo assistant preferences, LIVE recordings, media gallery and profile-photo selectors.
- LIVE Studio, camera/audio-only/gaming formats, live goals and creator tools.
- Co-host rooms with side-by-side, grid, panel, spotlight and roundtable layouts.
- Explicit Host A vs Host B, Host A/B/C, Host A/B/C/D and Hosts A & B vs C & D compositions.
- Team battles, gift scoring, top-gifter recognition and victory-lap preview.
- Gift catalogue and wallet preview, 1–50 gifter progression badges, League A fragment bands and leaderboard.
- Searchable Reference Vault covering every original image in both reference repositories.

## Stack

- React 19.3 + TypeScript
- Vite 8.4
- Supabase schema, migrations and Edge Function
- LiveKit room connection adapter

Use Node.js 22.12 or later.

## Run locally

```bash
npm install
npm run dev
```

## Backend setup

Copy `.env.example` to `.env.local` and add the public Supabase URL/key when backend services are ready. Apply the Supabase migrations and deploy the `livekit-token` Edge Function. LiveKit API secrets and Supabase service-role keys must remain server-side.

## Production boundary

Effects and sticker selection, local preferences, activity previews and reference browsing are available in the browser. Actual camera effects and video rendering, persistent uploads, realtime multi-host publishing/chat, recording playback, AI voice assistance, payment settlement and production Fan Club transactions still require configured and deployed services. Demo coins, statistics, messages, rankings and sample recordings are not live account data or real money.
