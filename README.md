# Tikora

A mobile-first social video and LIVE community built using the unified permanent Tikora reference ecosystem, indexed by `Tikora-References` and its feature-specific category repositories.

## Complete reference coverage

Tikora's Reference Vault indexes **3,085 source paths** across its permanent/category manifest (1,554 records) and the two additional intake manifests (1,531 records). All 1,531 additional intake records now load from exact-blob copies in permanent Tikora category repositories; their original source URLs, commits, paths and blob SHAs remain preserved as provenance. Of the 519 records originally sourced from the legacy `Reference` repository, 438 now load from verified identical copies in permanent category repositories. The remaining 81 records stay visible with an explicit unavailable-source status because the `ravaunrichards/Reference` upstream currently returns GitHub 404; restoring that upstream repository or providing its original files is required to recover those 81 images. Neither manifest nor feature artwork in `src/data.ts` uses temporary repositories as a runtime image host; feature images now load from permanent category repositories or bundled production assets.

The permanent master `Tikora-References` archive and every feature-specific reference collection remain in independent repositories. The Tikora application repository keeps only manifest metadata and selected production assets; the Reference Vault loads image binaries on demand from verified permanent category destinations. The deployed Render service builds the Vite `dist/` directory from the Tikora `main` branch and serves both public reference manifests with the app. No Git submodule initialization is needed. See [docs/REFERENCE_SOURCES.md](docs/REFERENCE_SOURCES.md) for direct links to the complete reference ecosystem.

See [docs/REFERENCE_INVENTORY.md](docs/REFERENCE_INVENTORY.md), [docs/REFERENCE_MAP.md](docs/REFERENCE_MAP.md), [docs/REFERENCE_SOURCES.md](docs/REFERENCE_SOURCES.md), [docs/GIFT_CATALOGUE.md](docs/GIFT_CATALOGUE.md) and [docs/CREATOR_MEDIA.md](docs/CREATOR_MEDIA.md).

## Product surfaces

- Home feed, 24-hour creator Stories with public/follower audiences and view tracking, creator discovery, creator profiles, editable profiles, public/follower/private post audience, photo/video posting, optional creator-owned audio attachments, likes, comments with photo/emoji/mentions, reposts, bookmarks, share destinations, inbox message threads and activity notifications.
- Creator Studio: effects and filters, sticker/GIF tray, text overlays, Fan Club controls and join preview, Livo assistant preferences, LIVE Highlights/Replays/Clips, media gallery with authenticated image/video uploads to private Tikora storage, video trim and profile-photo selectors.
- LIVE Studio with public/followers/invite-only audience, auto/standard/high quality preference, camera/audio-only/gaming formats, comments/co-host/replay controls, gift goals and a host-only pause/resume control for room gifting.
- Co-host rooms with side-by-side, grid, panel, spotlight and roundtable layouts.
- Separate Multi-Guest LIVE invitations, guest capacity, join/leave/removal controls and guest publishing permissions.
- Explicit Host A vs Host B, Host A/B/C, Host A/B/C/D and Hosts A & B vs C & D compositions.
- Team battles, gift scoring, top-gifter recognition and victory-lap preview.
- Daily creator Rankings with a Jamaica-midnight reset, weekly League standings, Popular LIVE discovery, completed-day Ranking History and access to the existing Send Gifts flow.
- Screen Time wellbeing: active Tikora foreground usage, seven-day history, configurable daily limits, break reminders and local-time sleep reminders, with private on-device storage.
- Three independent event countdowns for Noticeboard, Guest Showdown and LIVE Show, driven by shared Supabase schedules and Realtime updates.
- Database-backed 1,687-entry active gift catalogue with six price bands, search, source artwork links and favourites; server-side coin spending, LIVE gift combos, in-app sound cues, gift celebrations, realtime top-gifter feed, creator gross gift-coin ledger and server-enforced gifting controls. PayPal top-ups remain disabled until approved packages, merchant secrets and webhook deployment are configured.
- Production Supabase is synchronized to all 41 timestamped migrations; all eight repository Edge Functions are deployed and active. Local demo fixtures are disabled in production; see [Production activation requirements](docs/PRODUCTION_ACTIVATION.md) for the remaining provider setup.
- Searchable Reference Vault covering every original image in both reference repositories.
- More → Assets → Balance using the existing wallet; Personal Tools with the shared Activity Center, IndexedDB Offline Videos and downloadable profile QR; Business Center profile draft, existing Studio shortcut, Business Suite metrics and a safe local Promote planner.
- Settings and Privacy device preferences for profile visibility, activity status, content personalization, direct messages and notifications, plus server-backed LIVE gift receipt controls for account-level opt-out and Everyone/Followers-only sender policy.

## Stack

- React 19.3 + TypeScript
- Vite 8.4
- Supabase schema, migrations and Edge Function
- LiveKit room connection adapter

Use Node.js 24 or later.

## Run locally

```bash
npm install
npm run dev
```

## Backend setup

Copy `.env.example` to `.env.local` and add the public Supabase URL/key when backend services are ready. The verified Tikora Supabase project records all 41 migrations and the repository matches every version/name pair. All eight repository Edge Functions are deployed and active. Expired-story cleanup is scheduled every 15 minutes and has passed a live HTTP test. The Render site has the correct public Supabase URL/key and demo mode disabled. LiveKit and PayPal credentials are not configured; the private provider-health endpoint reports those integrations as not ready. PayPal top-ups remain disabled until real merchant credentials, a registered webhook, and approved coin packages/prices/currency are supplied. Migration 026 adds creator-owned post soundtracks with private Storage audience enforcement; migration 028 persists and enforces LIVE Studio room preferences; see [docs/CREATOR_MEDIA.md](docs/CREATOR_MEDIA.md) and [docs/LIVE_STUDIO.md](docs/LIVE_STUDIO.md). Migration `004` creates the private `tikora-media` bucket and policies; migrations `005` and `006` add activity notifications, profile media access, live-battle scoring and gift-driven goal progress. Migration `022` enforces one active goal per LIVE room, saves host goal changes atomically and publishes goal lifecycle/progress updates through Supabase Realtime. Migration `023` connects Viewer goals to deduplicated server heartbeats and Like goals to validated viewer Like actions. New accounts start with zero coins; no promotional/demo balance is minted. LiveKit API secrets, PayPal credentials, cleanup secrets and Supabase service-role keys must remain server-side. Migration 032 disables the legacy starter-gift rows and restricts trigger-only/internal security-definer RPC permissions; migrations 033–034 optimize RLS policies to evaluate `auth.uid()` once per statement; migration 035 consolidates overlapping permissive policies and restores the account-status helper required by moderation checks.

## Payments

Secure wallet top-ups use a PayPal-hosted checkout, verified server-side capture and signed webhooks. Coin packages are inactive until the platform configures pricing and merchant credentials. Tikora never collects raw card details. See [docs/PAYMENTS.md](docs/PAYMENTS.md).

## Production boundary

Effects and sticker selection are preview-only, with local preferences, activity previews and reference browsing available in the browser. Server-backed account registration, feed posts, likes, comments, follows, bookmarks, reposts, direct messages, notifications, media storage, wallet/gifting, co-host invitations, separate Multi-Guest guest sessions, LIVE rooms, gifts, creator gross-gift activity, goals and battle scores require the committed Supabase migrations numbered 001–041 and the Supabase/LiveKit configuration. Migration 011 adds live gift combos and creator gross gift-coin records; migration 012 corrects all 50 gifter thresholds and adds secure program enrollment/opt-out; migration 022 enforces a single active LIVE goal per room and streams persisted goal progress/lifecycle changes; migration 023 completes Viewer and Like goal progress from server-validated activity; migration 024 adds account-level gift receipt preferences, follower-only sender rules and host-controlled room pause/resume, enforced before the atomic gift wallet debit; these coins are not withdrawable cash. Browser-only preview behaviour is used where credentials or a migrated backend are absent. Actual camera filters/rendered video effects, LiveKit recording/egress, highlight generation, voice AI and payment top-ups, creator cash conversion and payouts still need an explicit platform revenue policy, provider integration, verified webhooks and reconciliation. Gross gift-coin activity is not withdrawable cash. Demo coins, statistics, messages, rankings and sample recordings are not live account data or real money.


Gifter level thresholds follow the cumulative gift-coin values in the reference screenshots (Level 1: 1 coin; Level 50: 97,500,000 coins). The reward reference supplies artwork but no claim or redemption rules, so rewards are not presented as claimable.


## Help Centre

The Help Centre includes searchable FAQs, Contact Support, Report a Problem and Account Assistance. Support requests require a signed-in account and migration `015_help_centre_support_requests.sql`; each user can view only their own submitted request records. Supabase Auth handles password-reset email delivery and the app provides the password-update step after recovery. Support-agent triage, response notifications and in-app replies still require a separately deployed privileged support workflow.


## Enigma and LIVE Guardian rankings

- The supplied `ENIGMA.png` avatar is available in Profile → Edit profile → Use Enigma avatar. Signed-in accounts save this as their profile avatar URL.
- Gift Gallery highlights the exact catalogue entries Enigmatic Creed and Guardian's Pledge (both listed at 4,999 coins in the dated catalogue snapshot).
- LIVE Viewer Rankings has separate Top viewers and Guardian tabs. Top Viewers use the supplied like/comment/gift-coin scoring formula with watch time as a tie-break. Weekly Guardian standings count only Guardian's Pledge gifts received by the LIVE creator.
- Migration 016 uses a fail-closed age verification gate for Top Viewer access. A trusted age-verification service must populate the server-only eligibility table before users can access that tab. Guardian standings are separate.


## Website and Android application

The requested `Tikora.html` entry point and the existing `index.html` both mount the same responsive Tikora React application. Build the website with `npm run build`; Vite writes the production site to `dist/`.

Tikora's Android app uses Capacitor 9 and shares the same frontend and backend adapters. Generate the Android Studio project with `npx cap add android`, sync it with `npx cap sync android`, and build a debug APK with `npm run android:debug` after the initial platform generation. The GitHub Actions workflow `.github/workflows/android.yml` builds the APK and uploads the Android source project and website as the `Tikora-Android-and-Website` artifact. See [docs/ANDROID_RELEASE.md](docs/ANDROID_RELEASE.md) for permissions, release signing and backend prerequisites.


## Screen Time and digital wellbeing

Screen Time records active foreground usage of Tikora on the current device, splits sessions across local calendar days, and keeps a rolling 30-day history for the seven-day summary. Users can set a soft daily limit, break interval and sleep wind-down reminder. Preferences and history are stored locally and are not sent to Supabase. Reminders are in-app prompts while Tikora is open; they do not block access or run after the app is closed. This is not Android's device-wide Usage Access service and does not monitor other apps. See [docs/SCREEN_TIME.md](docs/SCREEN_TIME.md).


## Video Gifts, Verification and Account Management

Migration 025 (025_video_gifts_verification_account_lifecycle.sql) adds video-post gifting through the existing wallet and gift catalogue, manual creator-verification requests, private Account Legacy contact nominations, reversible account deactivation and database-level visibility controls. Permanent deletion is handled by the authenticated delete-tikora-account Edge Function; deploy it with the SUPABASE_SERVICE_ROLE_KEY secret. Apply migrations 001–041 to the Tikora Supabase project only. Do not apply Tikora migrations to the separate Minglora project available in this workspace.

Fan Club already provides member access and creator-defined perks, but paid recurring subscriptions are not activated. Monetization reports gross gift coins and does not represent them as cash or withdrawable earnings. Creator revenue share, conversion, refunds and payouts need an approved platform policy and payment settlement integration before activation.

Run npm run check:account-monetization to verify video gifting, verification, legacy contacts and lifecycle safeguards.
