# Tikora

A mobile-first social video and LIVE community built using the complete visual and feature reference collections held in two separate GitHub repositories.

## Complete reference coverage

Tikora indexes all **1,669 source assets** through its in-app Reference Vault: 519 permanent Reference screenshots and 1,150 Temporary-Reference files. The manifest stores each original repository path, category, file size and source URLs. Images load on demand from their original repositories; neither source repo is modified and the roughly 520.7 MB binary library is not duplicated in Tikora's Git history.

See [docs/REFERENCE_INVENTORY.md](docs/REFERENCE_INVENTORY.md), [docs/REFERENCE_MAP.md](docs/REFERENCE_MAP.md) and [docs/GIFT_CATALOGUE.md](docs/GIFT_CATALOGUE.md).

## Product surfaces

- Home feed, 24-hour creator Stories with public/follower audiences and view tracking, creator discovery, creator profiles, editable profiles, public/follower/private post audience, photo/video posting, likes, comments with photo/emoji/mentions, reposts, bookmarks, share destinations, inbox message threads and activity notifications.
- Creator Studio: effects and filters, sticker/GIF tray, text overlays, Fan Club controls and join preview, Livo assistant preferences, LIVE Highlights/Replays/Clips, media gallery, video trim and profile-photo selectors.
- LIVE Studio with public/followers/invite-only audience, auto/standard/high quality preference, camera/audio-only/gaming formats, comments/co-host/replay controls and gift goals.
- Co-host rooms with side-by-side, grid, panel, spotlight and roundtable layouts.
- Ranking Center with Daily Ranking, A–D League fragments and progression, seven-day Ranking History, a midnight-UTC Next Update countdown and Popular LIVE discovery ordered by recent viewer activity.
- Separate Multi-Guest LIVE invitations, guest capacity, join/leave/removal controls and guest publishing permissions.
- Explicit Host A vs Host B, Host A/B/C, Host A/B/C/D and Hosts A & B vs C & D compositions.
- Team battles, gift scoring, top-gifter recognition and victory-lap preview.
- Three independent event countdowns for Noticeboard, Guest Showdown and LIVE Show, driven by shared Supabase schedules and Realtime updates.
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

Copy `.env.example` to `.env.local` and add the public Supabase URL/key when backend services are ready. Apply migrations `001` through `019` in order and deploy or redeploy the updated `livekit-token` Edge Function after migration 009. Migration `004` creates the private `tikora-media` bucket and policies; migrations `005` and `006` add activity notifications, profile media access, live-battle scoring and gift-goal progress. LiveKit API secrets and Supabase service-role keys must remain server-side.

## Production boundary

Effects and sticker selection, local preferences, activity previews and reference browsing are available in the browser. Server-backed account registration, feed posts, likes, comments, follows, bookmarks, reposts, direct messages, notifications, media storage, wallet/gifting, co-host invitations, separate Multi-Guest guest sessions, LIVE rooms, gifts, creator gross-gift activity, goals and battle scores require all fifteen migrations and the Supabase/LiveKit configuration. Migration 010 adds live gift combos and creator gross gift-coin records; migration 011 corrects all 50 gifter thresholds and adds secure program enrollment/opt-out; these coins are not withdrawable cash. Browser-only preview behaviour is used where credentials or a migrated backend are absent. Actual camera filters/rendered video effects, LiveKit recording/egress, highlight generation, voice AI and payment top-ups, creator cash conversion and payouts still need an explicit platform revenue policy, provider integration, verified webhooks and reconciliation. Gross gift-coin activity is not withdrawable cash. Demo coins, statistics, messages, rankings and sample recordings are not live account data or real money.


Gifter level thresholds follow the cumulative gift-coin values in the reference screenshots (Level 1: 1 coin; Level 50: 97,500,000 coins). The reward reference supplies artwork but no claim or redemption rules, so rewards are not presented as claimable.


## Help Centre

The Help Centre includes searchable FAQs, Contact Support, Report a Problem and Account Assistance. Support requests require a signed-in account and migration `014_help_centre_support_requests.sql`; each user can view only their own submitted request records. Supabase Auth handles password-reset email delivery and the app provides the password-update step after recovery. Support-agent triage, response notifications and in-app replies still require a separately deployed privileged support workflow.


## Enigma and LIVE Guardian rankings

- The supplied `ENIGMA.png` avatar is available in Profile → Edit profile → Use Enigma avatar. Signed-in accounts save this as their profile avatar URL.
- Gift Gallery highlights the exact catalogue entries Enigmatic Creed and Guardian's Pledge (both listed at 4,999 coins in the dated catalogue snapshot).
- LIVE Viewer Rankings has separate Top viewers and Guardian tabs. Top Viewers use the supplied like/comment/gift-coin scoring formula with watch time as a tie-break. Weekly Guardian standings count only Guardian's Pledge gifts received by the LIVE creator.
- Migration 015 uses a fail-closed age verification gate for Top Viewer access. A trusted age-verification service must populate the server-only eligibility table before users can access that tab. Guardian standings are separate.


## Ranking Center and Popular LIVE

The Ranking Center uses the reference League A–D fragment rules, division progressions, daily ranking badge artwork, server-calculated daily standings, a seven-day daily ranking history and a UTC-midnight Next Update countdown. Popular LIVE returns public active rooms ordered by recent viewer heartbeats. Apply migration `019_daily_rankings_popular_live_history.sql` after `001`–`018`; rankings remain empty until real gift events are recorded. Send gifts continues to use the existing Gift Gallery and atomic ledger.
