# Tikora: complete reference-to-product map

## Source inventory

Both repositories are kept separate. Exact duplicate files were removed from Temporary-Reference; unique source assets and folder structure were preserved.

| Source | Assets | Size | Tikora integration |
| --- | ---: | ---: | --- |
| `Reference` (legacy upstream unavailable) | 519 screenshots | 127.1 MB | 438 exact copies load from permanent category repositories; 81 await upstream restoration |
| [Temporary-Reference](https://github.com/ravaunrichards/Temporary-Reference) | 1,035 files | 364.5 MB | Temporary screenshots, cropped feature references, layouts, badges, gifts, league and avatar assets |
| **Total** | **1,554 assets** | **491.7 MB** | Indexed in `public/reference-manifest.json` and searchable in Creator Studio → Reference Vault |

**Current Reference Vault recovery status (16 December 2026):** the combined catalogue contains 3,085 source paths (1,554 permanent/category records plus 1,531 additional intake records). All 1,531 intake records resolve to verified permanent binary copies. Of the 519 legacy `Reference` records, 438 resolve to byte-identical permanent category copies; 81 remain marked unavailable because the `ravaunrichards/Reference` submodule upstream currently returns GitHub 404. Their source paths and blob SHAs remain preserved, but the original upstream repository or missing binaries must be restored before those images can load. The manifest stores each image's source repository, exact relative path, collection, name, size and original GitHub/raw URL. The complete original folder trees and upstream source pins are retained by the standalone `Tikora-References` archive and the appropriate feature-specific repositories; they are not mounted in the Tikora app repository. The app's Reference Vault filters recursively by those exact paths and displays each file's original folder. Images continue to load on demand from the source repositories, so the roughly 492 MB binaries are not duplicated in Tikora's Git history.

## Feature coverage map

| Reference collection / workflow | Tikora destination |
| --- | --- |
| LIVE setup, practice mode, LIVE controls, goals, creator stats and settings | LIVE Studio modal and room controls |
| Livo LIVE assistant and pin-card preference | Creator Studio → Livo assistant |
| Co-host FAQs, friend suggestions, quick invites, suggested creators and region/type preferences | LIVE room → Co-host invitation flow and preference data foundation |
| Side-by-side, fixed/fluid grid, fixed/fluid panel, full-screen, roundtable and spotlight | Shared LIVE stage-layout picker (available to Co-host and Multi-Guest modes) |
| Guests Layout collection (nine layouts) | LIVE stage layout picker plus the separate Multi-Guest guest roster and invitation workflow |
| Host A vs Host B; Host A/B/C; Host A/B/C/D; Hosts A & B vs C & D | LIVE room → Host composition selector |
| Battle score strips, team assignment, victory lap, gifts and top-gifter recognition | LIVE room → Battle and gift tray |
| Audio-only LIVE | LIVE Studio format selector and audio-only room stage |
| Gift catalogue and coin values | LIVE room → searchable Send a gift catalogue (1,687 reference entries), including Enigmatic Creed and Guardian's Pledge |
| LIVE gift acceptance and safety controls | Settings and Privacy → account-level gift receipt on/off and Everyone/Followers-only sender policy; LIVE host room controls → Pause gifts / Resume gifts (migration 024) |
| ENIGMA.png masked purple-hooded avatar | Profile editor → Enigma avatar preset, saved to the profile avatar URL |
| Viewer rankings: Top viewers and Guardian | LIVE room → Viewer rankings modal; Top Viewer points use capped likes/comments, gift coins and watch-time tie-breaks; weekly Guardian standings count only Guardian's Pledge gifts sent to the creator |
| Fan Club, fan badges, level milestones and supporter perks | Creator Studio → Fan Club |
| Gifter progression 1–50, badge sheets and reward groups | Profile → exact threshold-based badge gallery and Gifter Level Up Program opt-in/out |
| League A, B, C, D1 and D2–D5 fragment rules | Rankings → League tab, weekly gift-coin leaderboard and complete fragment reference guide |
| League promotion stages A3–A1, B5–B1, C5–C1 and D5–D1 | Rankings → League tab, division promotion path |
| Daily ranking podium and rank cards | Rankings → Daily tab, live top-three creator podium, No. 1–3 placements and all eight supplied badge assets |
| Daily ranking, including ranking badges | Rankings → Daily tab, gift-coin standings for the current Jamaica calendar day and next-midnight countdown |
| Public LIVE discovery and popularity | Rankings → Popular LIVE tab, ordered by recent server-recorded viewer heartbeats and LIVE gift activity |
| Previous daily standings | Rankings → History tab, calculated from completed gift-event days in Jamaica time (up to 30 days) |
| Effect picker categories: Trending, Intro & Outro, Basic, Vibe, Dynamic, Light and Fancy | Creator Studio → Effects & filters |
| Sticker/GIF tray, emoji, text and mood overlays | Creator Studio → Stickers & GIFs |
| Most-watch-time, Fan Club summary, LIVE milestones and recordings | Creator Studio overview and Recordings |
| Gallery, profile-picture and media-selection workflows | Creator Studio → Camera & media |
| Comments, photo/mention/voice/gift composer patterns | Post comment sheet with image, emoji and mention controls, plus LIVE chat controls |
| Activity notifications | Notifications screen and per-item read controls |
| 24-hour Stories | Dedicated Stories rail, authenticated photo/video upload, public/follower audience rules, story viewer and view tracking |
| Default profile avatar and supporting avatar references | Creator Studio media selector and Reference Vault |

## Product and implementation decisions

- Tikora has its own visual identity and product naming. Reference screenshots guide behaviour and scope; they are not copied as another application's branded interface.
- Co-host means multiple separate on-screen hosts sharing one LIVE room. It is not labelled as guest seats or Multi-Guest mode. Multi-Guest has separate invitations, capacity and participant records.
- The Reference Vault makes every source image discoverable by repository, original folder path (including nested folders), collection and search.
- Effects and stickers remain reference previews; no real camera filter or media-processing pipeline is connected. Cross-user notifications are stored in Supabase, but push delivery is not configured. AI voice assistance, recording playback and Fan Club transaction workflows still require their production services.
- Optional developer preview fixtures are not account data or real money. Production builds disable them; production profile counts are loaded from Supabase, and no sample users, posts, wallets or gift events were created.


## Additional reference workflows now implemented in the UI

- **Feed publishing:** text and photo/video attachments, topics, public/follower/private audience selection and Supabase-backed post persistence. Local fixture posts are development-only and disabled in production.
- **Post engagement:** like, comment, photo comment, emoji, creator mention, repost, bookmark, share sheet and hide/remove options.
- **Inbox:** searchable conversations, per-thread message history and local send flow.
- **Profile:** editable name, username and bio; Posts, Private, Reposts, Bookmarks and Liked tabs; gifter level badge gallery.
- **LIVE setup:** audience selection, quality preference, comments, co-host invitation and replay preferences; gift goal setup and progress.
- **LIVE host publishing:** when Supabase Auth and the LiveKit token Edge Function are configured, the host creates a `live_rooms` record, obtains a publish token, enables microphone/camera or screen share, and marks the room ended on exit.
- **Account:** Supabase email/password sign-up, sign-in, session restore and sign-out.
- **Creator assets:** real nine layout diagrams, four League A–D fragment references, eight daily ranking badges, fifty individual gifter badges, source gifter reward charts, audio-only reference and default avatar are wired into relevant screens.


## Backend persistence and external service requirements

The verified Tikora Supabase project already records all 35 timestamped migrations in the canonical `public` schema. Do not replay these migrations against production. CI replays the committed SQL only on a disposable local Supabase stack. The migrations cover:
- Core profiles, posts, follows, comments, wallets, gifts and LIVE rooms.
- LIVE room audience/participant permissions.
- Fan Clubs, supporter membership/perks, LIVE goals, invitations, recordings, notifications, editor drafts and creator preferences.
- Post reposts/bookmarks, direct messages and the private `tikora-media` Storage bucket.
- Activity notification triggers and profile-avatar access.
- LIVE battle scoreboards and gift-driven goal/battle score updates.
- LIVE viewer-ranking heartbeats and capped engagement windows, age-verified Top Viewer rankings, user-controlled ranking visibility, and weekly creator-specific Guardian standings.
- Private Help Centre support requests with account-owner-only access and immutable client-submitted status.

Migration 009 is already applied and the private `tikora-media` bucket created by migration 004 is present. The `cleanup-expired-stories` and `livekit-token` Edge Functions are not yet deployed; they require `STORIES_CLEANUP_SECRET` and LiveKit server credentials, respectively. Local fixture data is available only in Vite development when `VITE_TIKORA_DEMO_MODE=true`; production builds force demo mode off.


## Migration 008: atomic co-host capacity

- Adds atomic server-side capacity checks for pending and accepted Co-host invitations.
- Keeps Duo, Trio, Squad and Team 2v2 host limits separate from the Multi-Guest roster.

## Migration 009: ephemeral creator Stories

- Adds authenticated creator story publishing with public/follower audience enforcement.
- Stores story-view records and enforces a fixed 24-hour lifetime on the server.
- Adds private story-media storage policies aligned with each story's audience.

## Migration 007: live chat and co-host format enforcement

- Adds the persisted `cohost_format` to each LIVE room: Duo, Trio, Squad or Team 2v2.
- Adds a room-scoped `live_chat_messages` table with audience/member-aware RLS.
- Replaces the co-host invitation RPC so the selected host composition is enforced server-side, including pending invitations when calculating remaining capacity.
- The frontend persists the selected composition, listens for participant changes, refreshes the current roster, and loads/sends realtime LIVE chat when authenticated.

## Remaining provider-dependent production work

The visual workflows and source references are not a substitute for production media services. The following require deployment/configuration:
- LiveKit Egress and private recording storage for replays, highlights and clips.
- Video processing/WebRTC effects pipeline for actual camera filters, trim/render/export and soundtrack mixing.
- An AI service and policy/safety design for Livo voice, speech and automatic content cards.
- Payment provider onboarding, webhook verification, refund/chargeback handling and legal/compliance checks for wallet top-ups.
- The verified Tikora project has 35 recorded migrations, 63 public tables with RLS enabled and 141 public policies. Only `delete-tikora-account` is deployed; LiveKit, story-cleanup and PayPal functions still need provider secrets and deployment.
- Top Viewer access requires a trusted service-side age-eligibility record; the current frontend cannot create or alter that record.
- Help Centre support records are stored per authenticated account. A support-agent/admin console and in-app reply/notification workflow are still needed to operationalize responses; the client cannot read or modify other users' requests.


## Migration 010: separate LIVE Multi-Guest

- Adds room-level Multi-Guest enablement and guest capacity independently of the Co-host format.
- Adds separate invitation and participant tables, with expiring invitations and RLS-protected roster visibility.
- Adds host-only invitation, guest acceptance/decline, guest removal and self-leave RPCs.
- Extends private/follower LIVE membership checks to recognize accepted guests without inserting them into the Co-host participant table.
- Extends the LiveKit token function to grant publishing only to the host, accepted Co-hosts or accepted Multi-Guest participants.
- Extends the atomic gift ledger so an accepted guest can receive LIVE gifts.
- Adds Realtime publication for guest invitations and guest roster changes.

Migration 010 is already applied to the verified Tikora project. The `livekit-token` and `manage-live-participant` Edge Functions still need LiveKit credentials and deployment before server-issued tokens and participant moderation are active.


## Migration 011: LIVE gifting, combos and creator gross-gift records

- Defines the starter gift catalogue metadata, order, animation keys and combo windows. Migration 013 expands the selectable catalogue to all 1,687 gifts in the linked gift-list reference.
- Adds per-room sender/recipient/gift combo sessions and a combo count on each persisted gift event.
- Keeps the atomic wallet debit, gift event, gifter XP and League score update in the `send_gift` RPC; the existing gift-event notification and goal/battle triggers continue to fire.
- Adds a creator gross gift-coin ledger entry for each received gift, with an authenticated creator summary. This is gross gift-coin activity, not money or a withdrawable balance.
- Adds the 50-level XP threshold catalogue and durable earned-level-badge records using the existing Tikora badge sprite sheet.
- Adds an authenticated room-viewer top-gifter RPC, room gift-event RLS and Realtime publication for gifts, creator support rows and gifter badges.

No creator revenue-share percentage or coin-to-cash conversion is assumed. Cash settlements, wallet top-ups, refunds and withdrawals remain unavailable until their business rules and a payment provider are implemented.


## Migration 012: exact gifter thresholds and program enrollment

- Replaces the placeholder level increments with the 50 cumulative gift-coin thresholds transcribed from the supplied gifter progression screenshots.
- Adds one protected membership row per account, with an authenticated RPC for opting in and out.
- Preserves existing XP and earned badges when a user opts out, but blocks future XP progression while opted out.
- Reconciles existing badge rows after correcting the thresholds.

The reference's four reward tokens do not specify unlock levels, claim criteria or redemption rules. Reward entitlement and fulfilment are intentionally not represented as active claims until those rules are defined.


## Migration 013: expanded reference gift catalogue

- Adds image and source-provenance fields to the existing gifts table.
- Imports 1,687 unique names and coin prices from the gift-list site linked in `Reference/reference websites.txt`.
- Stores each image URL, gift detail-page URL and snapshot date.
- Deactivates old starter gifts rather than deleting them, preserving historical gift-event foreign keys.
- Does not infer USD cash value, licensed sound/animation files, creator settlement rates or payout entitlements from the third-party source.

Migration 013 is already applied in the verified Tikora project; its 1,687-item gift catalogue is reference-backed catalogue data, not sent gifts or user balances.


## Scheduled event countdowns

Noticeboard, Guest Showdown and LIVE Show each have a separate event countdown card on the Home screen. These are product-defined schedule surfaces, not direct reproductions of a screen in the supplied Reference or Temporary-Reference image inventory. They follow Tikora's existing visual system and read independent, read-only schedule records from Supabase migration 014. The existing Co-host, Multi-Guest and LIVE battle flows remain separate and are not reused as substitutes for these event schedules.


## Migration 015: Help Centre support requests

- Adds authenticated Contact Support and Report a Problem submissions in `public.support_requests`.
- Stores category, subject, message, optional affected feature and reproduction steps, impact, contact email and status.
- Enables row-level security so a signed-in user can create and read only their own request records. Client-side update/delete access is not granted.
- Account Assistance uses Supabase Auth password-reset email and an in-app password update step after the recovery link is opened.

Migration 015 is already applied in the verified Tikora project. Support-agent triage, email delivery and in-app replies are not implemented by this migration and still require a separate privileged support workflow.


## Migration 016: LIVE Top Viewer and Guardian rankings

- Adds viewer ranking visibility preferences with row-level security so each account can change only its own setting.
- Adds a server-managed age-eligibility table. Top Viewer ranking RPC calls fail closed until a trusted verification workflow marks the viewer eligible for their region, matching the supplied age restriction reference.
- Adds capped server-side watch-time heartbeats and per-viewer 10-minute like/comment point windows.
- Scores Top Viewers using the reference formula: 1 point per like (maximum 3 per 10 minutes), 1 point per comment (maximum 3 per 10 minutes), and 1 point per gift coin; watch time breaks ties.
- Adds a weekly creator-specific Guardian leaderboard. It counts only the exact `ref-guardian-s-pledge-4999` gift sent to that creator; ordinary gifts, Enigmatic Creed and the other Guardian-named catalogue gifts do not count. Guardian standings reset Monday at 00:00 Jamaica time (UTC-5), matching the supplied LIVE ranking timing reference.
- Does not grant cash value or invent other Guardian benefits. The Top Viewer age verification process and its trusted service-side integration must be configured before that ranking can be opened by a user.

## Migration 020: daily creator rankings, League and Popular LIVE

- Adds a daily creator leaderboard using gift-coin value received since 00:00 in `America/Jamaica`; the next update is the following Jamaica midnight. The existing atomic `send_gift` function and wallet ledger are not changed.
- Adds completed-day ranking history for the previous 1–30 days, reconstructed from immutable `gift_events` by Jamaica calendar date. No sample snapshots or fabricated scores are used.
- Adds a weekly League leaderboard read from the existing `league_scores` cycle written by `send_gift`, preserving the current weekly scoring rule.
- Adds public-only Popular LIVE discovery, ordered by recent viewer heartbeats and then gift-coin activity. Private and follower-only rooms are excluded.
- Adds the indexes and read-only RPC grants needed by the front end. Migration 020 is already applied; ranking queries use the live schema.

## Enigma and Guardian reference integration

- The Enigma profile avatar is the original `Temporary-Reference/Crop References/Profile Picture/ENIGMA.png` asset, offered as a preset in Profile → Edit profile.
- Enigmatic Creed and Guardian's Pledge are selected from the existing 1,687-item gift catalogue snapshot (4,999 coins each); the Guardian leaderboard is driven by Guardian's Pledge gift ledger events, not a parallel points system.


## Migration 021: secure wallet top-ups

- Adds inactive-by-default coin packages and per-user wallet top-up order snapshots.
- Adds authenticated PayPal order creation and capture Edge Functions plus PayPal signature-verified webhook handling.
- Credits verified payments through one idempotent database function that updates the wallet and immutable purchase transaction together.
- Leaves package pricing unconfigured until Tikora defines an approved coin-to-currency price policy and connects the Tikora Supabase project and PayPal merchant account.


## Migration 022: LIVE goal lifecycle and Realtime progress

- Retires older duplicate active goals and enforces at most one active goal per LIVE room.
- Adds the authenticated `set_tikora_live_goal` RPC, which verifies the active room host and atomically replaces the room's current goal.
- Publishes `live_goals` through Supabase Realtime so connected viewers receive gift-goal progress, completion and cancellation changes.
- Gift-goal progress is driven by persisted gift events. Viewer and Like progress is added by migration 023 using trusted server activity.
- Migration 022 is already applied to the verified Tikora Supabase project; do not replay it or apply Tikora migrations to the separate Minglora project.


## Migration 023: Viewer and Like LIVE goal progress

- Adds an internal, RLS-protected per-goal viewer ledger so each eligible viewer counts at most once toward a particular Viewer goal.
- Seeds Viewer goals with currently active, recently heartbeating viewers when the goal starts; subsequent viewer heartbeats advance the goal without counting refreshes or repeated heartbeats again.
- Excludes the LIVE host, accepted Co-hosts and accepted Multi-Guest participants from Viewer goal counts.
- Advances Like goals from the authenticated `record_tikora_live_viewer_like` RPC. The Top Viewer leaderboard still awards at most three ranking points per viewer per ten-minute window, while every valid Like action advances the goal.
- Goal updates use the existing `live_goals` Realtime stream, so viewers share the current count and completion state.
- Migration 023 is already applied to the verified Tikora Supabase project. The viewer deduplication ledger is not readable or writable by client roles.


## Migration 024: LIVE gifting controls

- Adds a default-on `gifts_enabled` setting to each LIVE room so the host can pause or resume all gift sends for that room.
- Adds per-account `allow_gifts` and `sender_policy` settings. The sender policy supports everyone or accounts that already follow the recipient.
- Adds authenticated, owner/host-checked RPCs for changing those controls and owner-only reads for account preferences.
- Extends the existing atomic `send_gift` transaction to check room state, recipient opt-out and follower eligibility before wallet debit. The catalogue, combo sessions, gift events, wallet transactions, creator ledger, gifter XP and ranking score remain the existing single path.
- Existing accounts and rooms default to allowing gifts, preserving the previous behavior until a control is changed. No payout, cash conversion or new payment integration is added.
- Migration 024 is already applied to the verified Tikora Supabase project; never replay it or apply Tikora migrations to the separate Minglora project.


## Screen Time and digital wellbeing

The two upstream reference source repositories remain separate and unchanged, with their source pins preserved in the standalone `Tikora-References` archive. Their indexed assets do not identify a distinct Screen Time collection, so Tikora extends its existing More → Settings flow instead of duplicating another preferences system.

- Tracks active foreground use of Tikora while the web app or Android app is visible.
- Splits usage at the user's local midnight and retains a rolling 30-day local history for the seven-day summary.
- Offers an optional daily usage limit, recurring break reminders and a configurable sleep wind-down time.
- Keeps history and preferences in device-local storage; no usage telemetry is sent to Supabase.
- Reminders appear inside Tikora only, do not block access, and do not run when the app is closed.
- Does not request Android Usage Access and does not inspect time spent in other apps.

- **More / Assets:** Balance opens the existing wallet rather than a second balance service.
- **Personal Tools:** Activity Center reuses notifications and invitations; Offline Videos uses device-local IndexedDB; Your QR Code encodes the profile/discovery link.
- **Creation & business tools:** Business stores a local business-profile draft; Business Suite aggregates existing wallet/gift-ledger figures; Tikora Studio links to the existing Creator Studio; Promote saves a plan only and does not create an advert.
- **Settings and Privacy:** device-local preference controls are exposed, with backend enforcement explicitly left as an implementation prerequisite.

## Migration 027: LIVE gifting access hardening

- Replaces the existing `send_gift` transaction function rather than creating a second gifting ledger.
- Rechecks that the sender and recipient accounts are active, the LIVE room is active and visible to the sender, the recipient is an active host/co-host/guest participant, and the recipient's account-level gift preferences allow the sender.
- Uses a shared lock on the LIVE room so concurrent gift sends remain compatible while host pause/resume updates wait for in-flight sends to finish.
- Keeps wallet debit, gift event, combo progression, gifter XP and League score updates in the existing atomic transaction.
- Migration 027 is already applied to the verified Tikora Supabase project. Do not replay it or apply Tikora migrations to the separate Minglora project.


## Migration 028: LIVE Studio room preferences

- Persists the creator-selected camera quality (Auto, Standard/720p, High/1080p), comments availability and replay preference on each LIVE room.
- Applies camera quality to host, accepted Co-Host and accepted Multi-Guest camera publishers through the existing LiveKit publisher helper.
- Enforces disabled comments in the database insert policy, not only in the client interface.
- Replay preference is stored only; actual recording does not start until LiveKit Egress and storage are configured.
