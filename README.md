# Tikora

A mobile-first social video and LIVE community built using the complete visual and feature reference collections held in two separate GitHub repositories.

## Complete reference coverage

Tikora indexes all **1,669 source assets** through its in-app Reference Vault: 519 permanent Reference screenshots and 1,150 Temporary-Reference files. The manifest stores each original repository path, category, file size and source URLs. Images load on demand from their original repositories; neither source repo is modified and the roughly 520.7 MB binary library is not duplicated in Tikora's Git history.

See [docs/REFERENCE_INVENTORY.md](docs/REFERENCE_INVENTORY.md), [docs/REFERENCE_MAP.md](docs/REFERENCE_MAP.md) and [docs/GIFT_CATALOGUE.md](docs/GIFT_CATALOGUE.md).

## Product surfaces

- Home feed, 24-hour creator Stories with public/follower audiences and view tracking, creator discovery, creator profiles, editable profiles, public/follower/private post audience, photo/video posting, likes, comments with photo/emoji/mentions, reposts, bookmarks, share destinations, inbox message threads and activity notifications.
- Creator Studio: effects and filters, sticker/GIF tray, text overlays, Fan Club controls and join preview, Livo assistant preferences, LIVE Highlights/Replays/Clips, media gallery, video trim and profile-photo selectors.
- LIVE Studio with public/followers/invite-only audience, auto/standard/high quality preference, camera/audio-only/gaming formats, comments/co-host/replay controls and gift goals.
- Co-Host with independent Host A vs Host B, Host A/B/C, Host A/B/C/D and Hosts A & B vs C & D compositions, host-only invitations, and room-level composition limits.
- Separate Multi-Guest LIVE invitations, guest capacity, join/leave/removal controls, guest publishing permissions, and its own stage using the nine Guest Layout references.
- Team battles, gift scoring, top-gifter recognition and victory-lap preview.
- Database-backed 1,687-gift reference catalogue with six price bands, name/price search, source artwork links, favourites and incremental rendering; server-side coin spending, LIVE gift combos, original in-app sound cues, full-stage gift celebrations, realtime top-gifter feed and creator gross gift-coin ledger.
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

Copy `.env.example` to `.env.local` and add the public Supabase URL/key when backend services are ready. Apply migrations `001` through `013` in order. Deploy or redeploy `livekit-token` after migration 009 and deploy `manage-live-participant` after migration 013. These functions use server-side LiveKit credentials; participant management also uses the server-side Supabase service-role key. Migration `004` creates the private `tikora-media` bucket and policies; migrations `005` and `006` add activity notifications, profile media access, live-battle scoring and gift-goal progress. LiveKit API secrets and Supabase service-role keys must remain server-side.

## Production boundary

Effects and sticker selection, local preferences, activity previews and reference browsing are available in the browser. Server-backed account registration, feed posts, likes, comments, follows, bookmarks, reposts, direct messages, notifications, media storage, wallet/gifting, co-host invitations, separate Multi-Guest guest sessions, LIVE rooms, gifts, creator gross-gift activity, goals and battle scores require all thirteen migrations and the Supabase/LiveKit configuration. Migration 010 adds live gift combos and creator gross gift-coin records; migration 011 corrects all 50 gifter thresholds and adds secure program enrollment/opt-out; these coins are not withdrawable cash. Browser-only preview behaviour is used where credentials or a migrated backend are absent. Actual camera filters/rendered video effects, LiveKit recording/egress, highlight generation, voice AI and payment top-ups, creator cash conversion and payouts still need an explicit platform revenue policy, provider integration, verified webhooks and reconciliation. Gross gift-coin activity is not withdrawable cash. Demo coins, statistics, messages, rankings and sample recordings are not live account data or real money.


Gifter level thresholds follow the cumulative gift-coin values in the reference screenshots (Level 1: 1 coin; Level 50: 97,500,000 coins). The reward reference supplies artwork but no claim or redemption rules, so rewards are not presented as claimable.
