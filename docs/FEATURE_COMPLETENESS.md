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

Screen Time is a local-device feature: it counts Tikora foreground time only, keeps a rolling 30-day history, and shows in-app reminders while the app is open. It does not use Android-wide Usage Access or inspect other apps. Stories are server-backed and require migration 009 plus an authenticated Supabase session; the cleanup Edge Function must be deployed and scheduled to remove expired media objects. Multi-Guest requires migration 010 and the updated `livekit-token` Edge Function to be deployed; live gift events, combo counts, creator gross gift-coin activity and the gift ledger and combo records require migration 011; exact gifter thresholds and program enrollment require migration 012; the expanded 1,687-entry catalogue requires migration 013; LIVE goal lifecycle atomicity and Realtime updates require migration 022; trusted Viewer and Like goal progress requires migration 023; account-level gifting preferences and host-controlled room pause/resume require migration 024; video gifts, creator verification requests, account-legacy nominations and account lifecycle controls require migration 025. The verified active Tikora Supabase project (ref `wqakxkumflxptmhwktoz`) already records 35 migrations, has 63 public application tables with RLS enabled, one private `tikora-media` Storage bucket (currently 0 objects), and one deployed `delete-tikora-account` Edge Function. The `public` schema is the canonical application schema; no separate `tikora` schema exists or should be created. The repository migration filenames match the 35 version/name pairs recorded in `supabase_migrations.schema_migrations`; the disposable local Supabase replay in CI validates that the committed SQL applies cleanly. Do not reset the hosted project or reapply its migration history. Some surfaces intentionally retain local browser preview behaviour when the user has not configured Supabase or LiveKit. The More screen adds device-local Offline Videos, QR profile/discovery links, a local business profile draft and local privacy/communication preferences. Business Suite is limited to existing Tikora wallet/gift-ledger/session figures. Promote saves a plan only and cannot launch or charge for ads. Effects are currently a preview-only catalogue/selection experience, not rendered outgoing camera filters. Local video selection and trim controls are not a server-side editor/export pipeline. Livo toggles are preferences, not a deployed AI voice/assistant service. Recording tabs are present, but actual recording/replay/highlight playback requires LiveKit Egress and storage. Migration 028 persists LIVE quality, comments and replay preferences; it does not provision Egress.

## Database and deployment prerequisites

The following migrations are committed in order, with unique versions:

1. `001_tikora_core.sql`
2. `002_live_room_access_hardening.sql`
3. `003_creator_studio_and_community.sql`
4. `004_social_interactions_and_media.sql`
5. `005_activity_notifications_and_profile_media.sql`
6. `006_live_battles_and_goals.sql`
7. `007_live_chat_and_cohost_formats.sql`
8. `008_atomic_cohost_capacity.sql`
9. `009_creator_stories.sql`
10. `010_live_multi_guest.sql`
11. `011_live_gifting_ledger.sql`
12. `012_gifter_level_program.sql`
13. `013_live_gift_reference_catalogue.sql`
14. `014_tikora_feature_countdowns.sql`
15. `015_help_centre_support_requests.sql`
16. `016_live_guardians_and_viewer_rankings.sql`
17. `017_fan_club_persistent_preferences.sql`
18. `018_fan_club_community.sql`
19. `019_live_participation_hardening.sql`
20. `020_daily_creator_rankings_popular_live.sql`
21. `021_wallet_topups.sql`
22. `022_live_goal_lifecycle_realtime.sql`
23. `023_live_viewer_like_goal_progress.sql`
24. `024_live_gifting_controls.sql`
25. `025_video_gifts_verification_account_lifecycle.sql`
26. `026_post_audio_soundtracks.sql`
27. `027_live_gifting_access_hardening.sql`
28. `028_live_studio_room_preferences.sql`
29. `029_inbox_reports.sql`
30. `030_direct_calls.sql`
31. `031_platform_account_moderation.sql`

Also required: configure Supabase URL/anon key, verify the existing 35-migration history and RLS configuration, deploy and schedule `cleanup-expired-stories` with a server-only `STORIES_CLEANUP_SECRET`, deploy/redeploy `livekit-token` after migration 010 with server-side LiveKit secrets so viewers can subscribe and accepted Multi-Guest participants can publish, enable Realtime publication (migrations 007, 010, 011, 012 and 022 add chat/participant/guest/gift/earning/enrollment/goal Realtime tables), configure PayPal merchant secrets and webhook, define and activate approved wallet top-up packages, verify the existing `delete-tikora-account` Edge Function and update it only when repository source changes, configure LiveKit Egress for recording, connect a production video-processing/effects export service, and configure AI services for Livo. Creator revenue-share policy, cash conversion and payouts still need separate business, legal and reconciliation work.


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

Migration 030 adds authenticated, participant-only one-to-one call records and lifecycle RPCs. Calls use unique LiveKit rooms, and the token Edge Function authorizes only the two participants; the caller may connect while ringing and the recipient may connect only after answering. The per-conversation Mute calls preference is checked in the database before a call can ring, including when the recipient is offline. The Inbox call center supports audio/video calls, answer, decline, cancel, mute microphone, camera toggle and hang-up. Native/browser push notification delivery is not configured, so incoming-call UI requires Tikora to be running. The live database already records migration 030. Production calling still requires the `livekit-token` Edge Function to be deployed and LiveKit server secrets to be configured and verified. Native/browser push notification delivery is not configured.
\n\n### Platform account moderation\n\nMigration 031 extends the existing account lifecycle guard with a `banned` status. A service-role-only moderation RPC applies or lifts bans and preserves a previously deactivated state. Existing restrictive account-lifecycle policies then hide banned accounts from public profiles, posts, comments, LIVE rooms and LIVE gift activity, while explicit filters exclude them from daily creator rankings, League standings and Popular LIVE discovery. Client users cannot ban, unban or reactivate a banned account. The moderation RPC is committed but must be applied to the verified Tikora Supabase project before it can be used.\n


## Verified live Supabase audit — 16 December 2026

The connected Tikora project is active and healthy. The live database is already provisioned; the repository is being synchronized to it rather than creating a second schema.

- Canonical application schema: `public`; a separate `tikora` schema does not exist.
- Migration history: 35 recorded migrations. The repository now contains the exact live version/name/SQL statements.
- Tables: 63 public tables; all 63 have RLS enabled.
- Storage: one private `tikora-media` bucket; currently zero stored objects.
- Edge Functions: all seven repository functions are deployed and report `ACTIVE`: `delete-tikora-account`, `livekit-token`, `manage-live-participant`, `cleanup-expired-stories`, `paypal-create-order`, `paypal-capture-order` and `paypal-webhook`. `cleanup-expired-stories` and `paypal-webhook` use handler-level authentication with platform JWT verification disabled; the remaining functions require Supabase JWT verification. LiveKit, story-cleanup and PayPal provider secrets are not exposed by the connected management interface, so their presence and validity remain unverified. The story cleanup scheduler and PayPal webhook registration also remain external setup tasks.
- Wallet safety: the live `wallets.coins` default and signup trigger both initialize new accounts at zero. No demo balance is issued.
- Catalogue: 1,699 gift rows exist, comprising 1,687 active catalogue entries and 12 inactive/retired rows.
- Storage: `tikora-media` is private, limited to 25 MiB per object, and permits the image/video/audio MIME types declared by the application. The bucket currently contains zero objects.

### Advisor findings and treatment

- Seven anonymous-executable SECURITY DEFINER functions are intentional public read/account-state RPCs; 37 authenticated-executable SECURITY DEFINER functions are application RPCs. Their grants and fixed search paths must be preserved unless a specific authorization flaw is demonstrated.
- Five RLS-enabled tables have no client policies and are service-role-only internal state: `gift_combo_sessions`, `live_goal_viewer_progress`, `live_ranking_age_verification`, `live_room_viewer_activity`, and `live_room_viewer_engagement_windows`.
- The performance advisor reports 39 unindexed foreign-key constraints and 38 unused-index notices. No indexes were dropped. Unused-index notices are not sufficient evidence for removal; foreign-key indexing should be reviewed and added through a separately tested migration.
- No production database changes were made during this audit. Do not reset the hosted project or replay its existing migration history.
