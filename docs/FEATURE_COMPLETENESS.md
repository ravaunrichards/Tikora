# Tikora reference implementation status

This report records what is present in the repository and what still requires real services. It intentionally does not equate a screenshot or local preview with production functionality.

## Source coverage

| Source | Indexed files | Original size | Location |
| --- | ---: | ---: | --- |
| Reference | 519 | 127.1 MB | [Source repository](https://github.com/ravaunrichards/Reference) |
| Temporary-Reference | 1,150 | 393.6 MB | [Source repository](https://github.com/ravaunrichards/Temporary-Reference) |
| **Total** | **1,669** | **520.7 MB** | `public/reference-manifest.json` |

All source files are indexed with their original paths, categories and GitHub/raw URLs. The original repositories remain unmodified and separate. The full 520.7 MB image library is not duplicated into Tikora's Git history; selected badge artwork already integrated in earlier builds is retained, and the complete library is available in the Reference Vault.

## Implemented in the Tikora repository

| Product area | What exists |
| --- | --- |
| Reference Vault | All 1,669 source images; repository, recursive original-folder and category filters; full source paths; lazy thumbnails and original-file links. The original folder trees are pinned as read-only Git submodules. |
| Screen Time | Active foreground Tikora usage tracking, local-day splitting, seven-day summary, daily-limit reminders, break intervals, sleep wind-down reminders and locally stored preferences/history (no backend migration required) |
| Stories | Authenticated photo/video story publishing, public/follower audience rules, story viewer, view records and server-enforced 24-hour expiry (migration 009) |
| Creator feed | Feed, text/image/video posts, optional creator-owned audio attachments with explicit playback, audience options, like/comment/repost/bookmark/share actions |
| Comments | Persisted post comments, attachment images, emoji and creator-mention picker |
| Creator identity | Supabase Auth flow, profile editing, private avatar upload and signed avatar URL |
| Creator directory | Supabase creator profile lookup, local fallback for preview |
| Inbox | Search, conversation list, persisted direct messages, message read-state updates, emote picker, Community Gifts link to the existing Gift Gallery, per-conversation chat-bubble and alert-tone preferences, message mute and notification suppression, pinned conversation ordering, and authenticated account reporting (migration 029). Inbox includes a Suggested accounts panel sourced from the existing creator directory and follows table; Co-host suggestions reuse that same directory without duplicating account records. Direct one-to-one audio/video calling now has participant-scoped call signaling, incoming/outgoing call controls, LiveKit media, and server-enforced muted-call suppression (migration 030; updated `livekit-token` Edge Function). |
| Notifications | Read/unread view, Supabase notification records and database triggers |
| Assets / Balance | More → Assets → Balance reuses the existing wallet, wallet synchronization, gift ledger and PayPal-hosted top-up modal; signed-in account owners can review their ten most recent recharge orders and payment status; coin balances are not represented as cash or creator payouts |
| Activity Center | Named Personal Tools route reuses existing notifications, incoming Co-host and Multi-Guest invitations and read-state controls |
| Offline Videos | Saves eligible HTTPS video posts into device-local IndexedDB with playback and removal; subject to origin download/CORS support and local storage retention |
| Your QR Code | Generates a downloadable QR PNG for the Tikora profile/discovery link; other-account links open creator discovery with the username prefilled |
| Business Center | Editable business identity draft saved locally; not published or server-searchable |
| Business Suite | Reuses existing synchronized wallet and creator gift ledger metrics and links to the existing Studio / Activity Center; no duplicate accounting ledger |
| Promote | Local promotion planner for an existing post; no ad account, audience delivery, billing or campaign launch is connected |
| Settings and Privacy | Local device preferences for private-profile intent, activity status, content personalization, DM preference and notifications; server enforcement is not implemented |
| Creator Studio | Effects catalogue and local LIVE camera preview overlays, sticker/text tools, Fan Club preferences/membership path, Livo preferences, camera/media selection and local audio/video preview controls; full video soundtrack mixing/export is not implemented |
| Fan Club | Enable/disable, join preview and membership/perk schema |
| Livo | Assistant/pin-card preferences and creator shortcuts |
| LIVE room creation | Supabase room creation, audience/quality controls, LiveKit publish-token request and host mic/camera/screen-share path |
| LIVE viewer | Authenticated LIVE directory, audience-authorized subscription-only viewer tokens, host/co-host/guest publishing authorization and remote audio/video track mounting |
| Co-host | Duo/Trio/Squad/Team 2v2 arrangements persisted per room, discovery tabs/filters, invitation send/accept/decline RPCs, realtime participant refresh and server-side composition-limit enforcement |
| Multi-Guest | Separate guest invitation and participant tables, 10-minute invitations, accept/decline, host capacity/enable controls, independent guest roster, guest LiveKit publish authorization, guest leave/removal and gift receiving (migrations 010 and 019) |
| Guest Layouts | Nine independent Multi-Guest stage layouts (Side by Side, Fixed Grid, Fluid Grid, Fixed Panel, Fluid Panel, Full Screen, Roundtable 1, Roundtable 2 and Spotlight), responsive tile styling, per-room saved selection, LiveKit video in participant tiles and host-only layout changes; Co-host composition remains separate |
| LIVE chat | Room chat table, RLS, authenticated send, initial history load and realtime message subscription |
| Video Gifts | Published video posts can receive catalogue gifts through the same wallet balance; server-side RPC validates post type, visibility, sender/recipient state and records an atomic wallet debit plus video-gift event (migration 025) |
| Monetization | Creator view combines existing LIVE gross gift ledger and video gift totals; cash conversion, revenue share, subscriptions and payouts are clearly not enabled |
| Subscriptions and Perks | Existing Fan Club supports member access, manual creator-defined level perks, exclusive posts and chat; it is not recurring paid billing (migration 018) |
| Verification | Public creator badge is driven only by service-managed verified-account rows; creator requests are stored for manual review and cannot self-approve (migration 025) |
| Account Legacy | Private nomination of an active Tikora username for future review; it does not grant access or transfer ownership (migration 025) |
| Account lifecycle | Reversible deactivation and service-role-only platform bans; restrictive policies hide deactivated/banned profiles, posts, comments, LIVE rooms and gift activity; public daily/League rankings and Popular LIVE also exclude banned accounts. Permanent deletion requires prior deactivation, JWT/username confirmation and a server-only Edge Function (migrations 025 and 031) |
| Gifts and wallet | 1,687-entry reference snapshot with six price bands, name/price search, source artwork links, favourites, incremental rendering and 500-row Supabase pagination; authenticated wallet sync, atomic gift ledger, quantity/favourites, combo count, synthesized sound cues, full-stage gift celebrations, top-three LIVE gifter ranking, and PayPal-hosted top-ups with signed webhook verification and atomic/idempotent wallet credit (migrations 011, 013 and 021) |
| Creator gift activity | Per-gift gross gift-coin ledger for the recipient, account summary, Realtime refresh and explicit separation from cash/withdrawable earnings (migration 011) |
| Gifting controls | Server-backed account receipt opt-out, Everyone/Followers-only sender policy and host-only per-room pause/resume; enforced by the existing atomic `send_gift` RPC before wallet debit, with default-on settings to preserve current behaviour (migration 024) |
| Goals and battles | Persistent LIVE goals with host-checked atomic create/replace, one active goal per room, cancellation and Realtime progress/lifecycle updates (migration 022); gift-event coins advance Gift goals; unique eligible viewer heartbeats advance Viewer goals once per goal; validated Like actions advance Like goals without weakening the Top Viewer point cap (migration 023). Battle start/end RPCs, gift-driven team scoring and realtime scoreboard remain on migration 006 |
| Rankings and League | Daily creator leaderboard ranked by gift-coin value received in Jamaica time; weekly League leaderboard using the existing `league_scores` / `send_gift` scoring; A/B/C/D1 and D2–D5 fragment rules plus A3→A1, B5→B1, C5→C1 and D5→D1 promotion paths; Popular LIVE public-room discovery ranked by recent viewer heartbeats; daily ranking history for completed days; and a Jamaica-midnight reset countdown (migration 020) |
| Gifter progression | Exact 50 cumulative gift-coin thresholds from the reference (1 to 97,500,000), local sprite-sheet badges, protected XP and earned-badge records, profile progress and secure opt-in/out controls (migrations 011–012) |
| Gifter rewards | Four reference reward tokens are visible as artwork only; claim eligibility, reward definitions, fulfilment and redemption are not specified by the reference and remain unimplemented |

## Browser preview versus live service

Screen Time is a local-device feature: it counts Tikora foreground time only, keeps a rolling 30-day history, and shows in-app reminders while the app is open. It does not use Android-wide Usage Access or inspect other apps. Stories are server-backed and require migration 009 plus an authenticated Supabase session; the cleanup Edge Function must be deployed and scheduled to remove expired media objects. Multi-Guest requires migration 010 and the updated `livekit-token` Edge Function to be deployed; live gift events, combo counts, creator gross gift-coin activity and the gift ledger and combo records require migration 011; exact gifter thresholds and program enrollment require migration 012; the expanded 1,687-entry catalogue requires migration 013; LIVE goal lifecycle atomicity and Realtime updates require migration 022; trusted Viewer and Like goal progress requires migration 023; account-level gifting preferences and host-controlled room pause/resume require migration 024; video gifts, creator verification requests, account-legacy nominations and account lifecycle controls require migration 025. Migrations 001–031 are committed but have not been applied to a verified Tikora Supabase project. The connected Supabase project is labelled `Tikora`, but its live migration history and schema are Minglora-only and it lacks Tikora `dm_messages` and `live_rooms` tables; it also has no deployed `livekit-token` Edge Function. Do not apply Tikora migrations or deploy Tikora functions to that database. Some surfaces intentionally retain local browser preview behaviour when the user has not configured Supabase or LiveKit. The More screen adds device-local Offline Videos, QR profile/discovery links, a local business profile draft and local privacy/communication preferences. Business Suite is limited to existing Tikora wallet/gift-ledger/session figures. Promote saves a plan only and cannot launch or charge for ads. Effects are currently a preview-only catalogue/selection experience, not rendered outgoing camera filters. Local video selection and trim controls are not a server-side editor/export pipeline. Livo toggles are preferences, not a deployed AI voice/assistant service. Recording tabs are present, but actual recording/replay/highlight playback requires LiveKit Egress and storage. Migration 028 persists LIVE quality, comments and replay preferences; it does not provision Egress.

## Database and deployment prerequisites

Tikora's database definition is maintained in **32 sequential, timestamped Supabase migrations** under `supabase/migrations/`. The chain creates the dedicated `tikora` schema, application tables, RLS policies, RPCs, indexes, Realtime publication entries and Storage policies. It must be tested as a complete chain on an isolated local Supabase stack before it is applied remotely.

The verified remote target is the active Supabase project named **Tikora**, project ref `wqakxkumflxptmhwktoz`. Its live inventory was checked before provisioning: there is currently no Tikora application schema, no application tables, no migration history, no Storage buckets and no deployed Tikora Edge Functions. A platform-owned public RLS event-trigger helper is present and is hardened by migration `20261215000032_harden_rls_event_trigger_privileges.sql`.

The repository's migration chain has **not yet been applied** to that remote project. Do not use a database reset against the hosted project. After the full local migration test passes, link the repository to the verified project ref, inspect `supabase migration list --remote`, and apply the committed migrations with the Supabase CLI. Do not use the Supabase project that hosts Minglora or any other application's data.

The frontend and all Supabase Edge Function clients use the dedicated `tikora` schema. The API must expose `tikora` through PostgREST, while Storage policies continue to target Supabase's `storage` schema. Keep the two reference repositories read-only; no reference content or user data is copied into the remote database.

## Current visual effects boundary

Selected effects, stickers and text overlays are now applied to the local LiveKit camera preview using browser CSS and overlay layers. These are live preview effects only: they are not a frame-by-frame render/export pipeline and may differ from the full third-party reference filter rendering.


### Gifting payment boundary

Migration 011 adds transaction-level gift-combo records and a creator gross gift-coin ledger. Migration 021 adds PayPal-hosted wallet top-ups, server-side order/capture verification, signed webhook validation and an idempotent wallet-credit transaction. Packages remain inactive until Tikora defines coin quantities, fiat prices and a currency, and configures its PayPal merchant account. Tikora never receives raw card data. Saved-card vaulting is not implemented. Migration 021 does not define creator revenue share or coin-to-cash conversion; gross gift coins are not withdrawable. Refunds, payouts and cash settlement remain separate work.


### Gifter reward boundary

The source reward screenshot displays four reward tokens but does not define reward names, level eligibility, claim conditions, fulfilment or redemption. The repository displays the supplied reward artwork but does not claim that rewards are currently claimable. These rules need a source-backed specification before a reward wallet or redemption flow is added.


## Independent event countdowns

The Home screen includes three separate countdown cards for Noticeboard, Guest Showdown and LIVE Show. Each card reads its own shared Supabase schedule row, updates every second, changes to LIVE NOW when its start time is reached, and changes to ENDED when its end time is reached. The cards show NOT SCHEDULED until a start timestamp is configured. Migration 014 supplies the shared read-only schedule table and Realtime publication. Official event dates must be entered by a trusted platform administrator; the UI does not invent dates or allow public clients to modify them.
| Fan Club and Heart Me | Authenticated Fan Club discovery, join/leave, member-only updates and chat, member roster and creator moderation, manual fan levels and perks, private community link, shared Heart Me identity and member contributions, supporter recognition and notifications (migration 018) |


### Wallet top-up activation

The checkout UI and PayPal Edge Functions are committed with migration 021. This is not an active merchant configuration: no coin package prices are seeded, and checkout cannot start until the platform sets approved package values, configures PayPal credentials and registers the webhook. PayPal hosts payment approval; Tikora does not collect card numbers, expiry dates or CVV. Saved-card storage and creator cash payouts are not implemented. See [PAYMENTS.md](PAYMENTS.md).

## Creator camera capture and audio attachments

The Create composer now provides a device-camera capture hint plus the existing image/video picker and a separate creator-owned audio attachment. Soundtracks are stored in the existing private media bucket and are signed only for viewers authorized by the linked post's owner/public/follower visibility policy. Audio is explicit-playback only and does not change `media_type`, video-gifting rules or the existing synthesized LIVE gift sounds. Apply migration 026 before using sound attachments with the production Supabase project. Camera capture depends on the target browser/WebView and device permissions; soundtrack playback is not a video mixing or export pipeline.


### Inbox controls and account reporting

Migration 029 adds RLS-protected inbox preferences and private user reports. The client stores message/call mute preferences, pin state, bubble style and alert tone per conversation; realtime direct-message inserts update the open thread and play the selected tone unless message alerts are muted. The report RPC validates the target, reason, detail length and daily rate limit. Apply migration 029 to the Tikora Supabase project before relying on account-synced preferences or report submission. The Community Gifts action routes to the existing Gift Gallery, and suggested creators reuse existing discovery/Co-host suggestion functionality; neither creates duplicate catalogues or creator directories.


### Direct audio and video calls

Migration 030 adds authenticated, participant-only one-to-one call records and lifecycle RPCs. Calls use unique LiveKit rooms, and the token Edge Function authorizes only the two participants; the caller may connect while ringing and the recipient may connect only after answering. The per-conversation Mute calls preference is checked in the database before a call can ring, including when the recipient is offline. The Inbox call center supports audio/video calls, answer, decline, cancel, mute microphone, camera toggle and hang-up. Native/browser push notification delivery is not configured, so incoming-call UI requires Tikora to be running. Production remains blocked until the actual Tikora Supabase database is identified, migration 030 is applied there, the updated token Edge Function is deployed, and LiveKit server secrets are verified.
\n\n### Platform account moderation\n\nMigration 031 extends the existing account lifecycle guard with a `banned` status. A service-role-only moderation RPC applies or lifts bans and preserves a previously deactivated state. Existing restrictive account-lifecycle policies then hide banned accounts from public profiles, posts, comments, LIVE rooms and LIVE gift activity, while explicit filters exclude them from daily creator rankings, League standings and Popular LIVE discovery. Client users cannot ban, unban or reactivate a banned account. The moderation RPC is committed but must be applied to the verified Tikora Supabase project before it can be used.\n