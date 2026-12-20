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
| Creator directory | Supabase creator profile lookup; local fixture fallback is available only in explicit Vite development demo mode |
| Inbox | Search, conversation list, persisted direct messages, message read-state updates, emote picker, Community Gifts link to the existing Gift Gallery, per-conversation chat-bubble and alert-tone preferences, message mute and notification suppression, pinned conversation ordering, and authenticated account reporting (migration 029). Inbox includes a Suggested accounts panel sourced from the existing creator directory and follows table; Co-host suggestions reuse that same directory without duplicating account records. Direct one-to-one audio/video calling now has participant-scoped call signaling, incoming/outgoing call controls, LiveKit media, and server-enforced muted-call suppression (migration 030; updated `livekit-token` Edge Function). |
| Notifications | Read/unread view, Supabase notification records and database triggers |
| Assets / Balance | More → Assets → Balance reuses the existing wallet, wallet synchronization, gift ledger and PayPal-hosted top-up modal; signed-in account owners can review their ten most recent recharge orders and payment status; coin balances are not represented as cash or creator payouts |
| Activity Center | Named Personal Tools route reuses existing notifications, incoming Co-host and Multi-Guest invitations and read-state controls |
| Offline Videos | Saves eligible HTTPS video posts into device-local IndexedDB with playback and removal; subject to origin download/CORS support and local storage retention |
| Your QR Code | Generates a downloadable QR PNG for the Tikora profile/discovery link; other-account links open creator discovery with the username prefilled |
| Business Center | Editable business identity draft saved locally; not published or server-searchable |
| Business Suite | Reuses existing synchronized wallet and creator gift ledger metrics and links to the existing Studio / Activity Center; no duplicate accounting ledger |
| Promote | Local promotion planner for an existing post; no ad account, audience delivery, billing or campaign launch is connected |
| Settings and Privacy | Supabase-backed, per-account preferences for private-profile intent, activity status, content personalization, direct-message policy and notifications. Private-profile preference is used by selected discovery/ranking queries, but full endpoint coverage is not yet verified. Direct-message policy is enforced at the database boundary by the recipient-policy RLS helper in migration `20261220083507_enforce_dm_message_privacy.sql` (Everyone, Followers, and No one; missing preferences default to Followers). Activity-status, recommendation-personalization and push-delivery behavior remain unimplemented or provider-dependent. |
| Creator Studio | Effects/stickers are developer-preview references and disabled in production; Fan Club preferences/membership path, Livo preferences, camera/media selection and local audio/video preview controls remain; full video soundtrack mixing/export is not implemented |
| Fan Club | Enable/disable, join/leave and membership/perk schema; no sample creator clubs or member records are seeded |
| Livo | Assistant/pin-card preferences and creator shortcuts |
| LIVE room creation | Supabase room creation, audience/quality controls, LiveKit publish-token request and host mic/camera/screen-share path |
| LIVE viewer | Authenticated LIVE directory, audience-authorized subscription-only viewer tokens, host/co-host/guest publishing authorization and remote audio/video track mounting |
| Co-host | Duo/Trio/Squad/Team 2v2 arrangements persisted per room, discovery tabs/filters, invitation send/accept/decline RPCs, realtime participant refresh and server-side composition-limit enforcement |
| Multi-Guest | Separate guest invitation and participant tables, 10-minute invitations, accept/decline, host capacity/enable controls, independent guest roster, guest LiveKit publish authorization, guest leave/removal and gift receiving (migrations 010 and 019) |
| Guest Layouts | Nine reference-matched LIVE grids with exact total seat maximums (host included): Side by Side (10), Fixed Grid (9), Fluid Grid (3), Fixed Panel (4), Fluid Panel (3), Full Screen (1), Roundtable 1 (8), Roundtable 2 (9) and Spotlight (9); one shared stage, host in the first real seat, co-hosts and guests in the same seat palette, visible empty seats, reference-proportioned grid/overlay geometry, per-room seat settings, LiveKit video tiles and host-only layout changes |
| LIVE chat | Room chat table, RLS, authenticated send, initial history load and realtime message subscription |
| Video Gifts | Published video posts can receive catalogue gifts through the same wallet balance; server-side RPC validates post type, visibility, sender/recipient state and records an atomic wallet debit plus video-gift event (migration 025) |
| Monetization | Creator view combines existing LIVE gross gift ledger and video gift totals; cash conversion, revenue share, subscriptions and payouts are clearly not enabled |
| Subscriptions and Perks | Existing Fan Club supports member access, manual creator-defined level perks, exclusive posts and chat; it is not recurring paid billing (migration 018) |
| Verification | Public creator badge is driven only by service-managed verified-account rows; creator requests are stored for manual review and cannot self-approve (migration 025) |
| Account Legacy | Private nomination of an active Tikora username for future review; it does not grant access or transfer ownership (migration 025) |
| Account lifecycle | Reversible deactivation and service-role-only platform bans; restrictive policies hide deactivated/banned profiles, posts, comments, LIVE rooms and gift activity; public daily/League rankings and Popular LIVE also exclude banned accounts. Permanent deletion requires prior deactivation, JWT/username confirmation and a server-only Edge Function (migrations 025 and 031) |
| Gifts and wallet | 1,699 live gift rows (including the 1,687-entry reference snapshot) with six price bands, name/price search, source artwork links, favourites, incremental rendering and 500-row Supabase pagination; server-side wallet/gift-ledger code, combo count, synthesized sound cues, full-stage gift celebrations and LIVE gifter ranking are implemented (migrations 011, 013 and 021). Seven USD top-up packages are active and custom purchases are enabled for 100–100,000 coins; the latest protected provider-health probe reports PayPal Sandbox and Live OAuth/webhook configuration are not configured. |
| Creator gift activity | Per-gift gross gift-coin ledger for the recipient, account summary, Realtime refresh and explicit separation from cash/withdrawable earnings (migration 011) |
| Gifting controls | Server-backed account receipt opt-out, Everyone/Followers-only sender policy and host-only per-room pause/resume; enforced by the existing atomic `send_gift` RPC before wallet debit, with default-on settings to preserve current behaviour (migration 024) |
| Goals and battles | Persistent LIVE goals with host-checked atomic create/replace, one active goal per room, cancellation and Realtime progress/lifecycle updates (migration 022); gift-event coins advance Gift goals; unique eligible viewer heartbeats advance Viewer goals once per goal; validated Like actions advance Like goals without weakening the Top Viewer point cap (migration 023). Battle start/end RPCs, gift-driven team scoring and realtime scoreboard remain on migration 006 |
| Rankings and League | Daily creator leaderboard ranked by gift-coin value received in Jamaica time; weekly League leaderboard using the existing `league_scores` / `send_gift` scoring; A/B/C/D1 and D2–D5 fragment rules plus A3→A1, B5→B1, C5→C1 and D5→D1 promotion paths; Popular LIVE public-room discovery ranked by recent viewer heartbeats; daily ranking history for completed days; and a Jamaica-midnight reset countdown (migration 020) |
| Gifter progression | Exact 50 cumulative gift-coin thresholds from the reference (1 to 97,500,000), local sprite-sheet badges, protected XP and earned-badge records, profile progress and secure opt-in/out controls (migrations 011–012) |
| Gifter rewards | Four reference reward tokens are visible as artwork only; claim eligibility, reward definitions, fulfilment and redemption are not specified by the reference and remain unimplemented |

## Browser preview versus live service

Screen Time is a local-device feature: it counts Tikora foreground time only, keeps a rolling 30-day history, and shows in-app reminders while the app is open. It does not use Android-wide Usage Access or inspect other apps. Stories are server-backed and migration 009 is applied; `cleanup-expired-stories` is deployed and scheduled every 15 minutes with a Vault-backed token. A real request returned HTTP 200; no expired stories existed to delete during verification. Multi-Guest schema and invitation RPCs from migration 010 are applied; `livekit-token` and `manage-live-participant` are deployed, but real publishing and participant moderation still require valid LiveKit credentials and end-to-end verification. The live gift ledger, gifter progression, active 1,687-entry catalogue, LIVE goals, trusted Viewer/Like progress, gifting controls, video gifts, creator verification, account legacy and account lifecycle schema are all present in the verified project (migrations 011–025). The remaining migrations through 041 are also recorded in production.

Local fixture posts, creators, chat threads, notifications, LIVE comments, sample milestones and invented profile metrics are disabled in production. They can only be enabled in a Vite development server with `VITE_TIKORA_DEMO_MODE=true`; production builds force the flag off. Production posts, profiles, follows, likes, bookmarks, reposts, chats, notifications and profile counts are loaded from Supabase. The More screen adds device-local Offline Videos, QR profile/discovery links, a local business profile draft and local privacy/communication preferences. Business Suite is limited to existing Tikora wallet/gift-ledger/session figures. Promote saves a plan only and cannot launch or charge for ads. Effects and stickers are reference previews only and are disabled in production until a real camera-processing pipeline exists. Local video selection and trim controls are not a server-side editor/export pipeline. Livo toggles are preferences, not a deployed AI voice/assistant service. Recording tabs are present, but actual recording/replay/highlight playback requires LiveKit Egress and storage. Migration 028 persists LIVE quality, comments and replay preferences; it does not provision Egress.

## Database and deployment prerequisites

The repository contains 84 timestamped migration files and the connected production project reports 82 migration records. The 82 applied version/name pairs are reconciled. Two repository migrations remain pending in production: `20261219150000_044_seed_tiktok_style_coin_packages` and `20261220081500_tikora_cleanup_private_header`. The cleanup scheduler is already configured manually with the private header; its follow-up migration preserves that configuration on fresh/rebuilt environments. The coin-package seed remains pending review of existing package rows and settings. CI replays committed SQL only on a disposable local Supabase stack; it does not authorize a hosted migration. Never reset, replay or push migrations to production without deliberate review.

Verified production baseline:

- Canonical schema: `public`; 75 public tables were returned by the connected project and all 75 have RLS enabled. Policy counts and intended grants require a fresh access audit.
- Private Storage bucket: `tikora-media`.
- The live `gifts` table contains 1,699 rows. Gift events, video gift events and user wallet transactions returned zero rows in the connected inventory. The seven top-up packages and eight top-up orders are separate from gift events and wallet transactions.
- The connected inventory returned 1 profile, 1 wallet, 101 live rooms, 101 live participants, 7 top-up packages and 8 top-up orders. Posts, gift events, video gift events, stories, notifications, fan clubs and fan-club memberships returned zero rows. These counts are a point-in-time inventory and do not classify records as sample or production user data.
- Three feature-countdown configuration rows exist, but their start/end timestamps are unset; the Home cards correctly show NOT SCHEDULED until an administrator enters real dates.
- All 17 deployed Edge Functions report `ACTIVE`, and their deployed `verify_jwt` settings match `supabase/config.toml`. `livekit-token` and `manage-live-participant` intentionally validate caller sessions with `auth.getUser()` in their handlers while gateway verification is disabled. A protected provider-health probe reports LiveKit configured but disconnected because the provider rejects the credentials (invalid API key or API key/secret/server URL mismatch); PayPal Sandbox and Live OAuth/webhook configuration are not configured.

The browser app uses the public Supabase URL and publishable key from `.env.example`. The production CI and Android workflows copy that file into `.env.local` and verify that the built JavaScript bundle contains the configured Supabase endpoint/key and that demo mode is disabled.

Before activating the remaining integrations, configure and verify the server-only provider secrets. The functions are already deployed; redeploy only after source changes. LiveKit requires `LIVEKIT_URL`, `LIVEKIT_API_KEY` and `LIVEKIT_API_SECRET`. PayPal uses environment-specific `PAYPAL_SANDBOX_CLIENT_ID`, `PAYPAL_SANDBOX_CLIENT_SECRET`, `PAYPAL_SANDBOX_API_BASE`, `PAYPAL_SANDBOX_WEBHOOK_ID` and `PAYPAL_LIVE_CLIENT_ID`, `PAYPAL_LIVE_CLIENT_SECRET`, `PAYPAL_LIVE_API_BASE`, `PAYPAL_LIVE_WEBHOOK_ID` secrets. The public app URL is stored in Vault as `tikora_app_url`; no `TIKORA_APP_URL` Edge Function secret is required. The cleanup token and schedule are already managed through Vault and pg_cron. Supabase platform keys are injected into Edge Functions by Supabase. The `wallet_topup_packages` table currently contains seven active USD packages; custom coin purchases are enabled from 100 to 100,000 coins. The `wallet_topup_orders` table contains eight records. The latest protected provider-health probe reports PayPal Sandbox and Live OAuth/webhook configuration are not configured; verify OAuth and capture-webhook registration before treating real-money checkout as operational. LiveKit recording/replay requires Egress and storage configuration. Livo still needs a real AI service integration. Creator revenue-share policy, cash conversion and payouts still need separate business, legal and reconciliation work.


## Current visual effects boundary

Effects, stickers and text overlays remain developer-preview references only. Their controls are disabled in production until a real camera-processing and render/export pipeline is connected; no outgoing camera filter or edited clip is claimed as active.


### Gifting payment boundary

Migration 011 adds transaction-level gift-combo records and a creator gross gift-coin ledger. Migration 021 adds PayPal-hosted wallet top-ups, server-side order/capture verification, signed webhook validation and an idempotent wallet-credit transaction. Seven USD packages are currently active and custom coin purchases are enabled from 100 to 100,000 coins. PayPal OAuth, webhook registration and payment capture must be verified before treating checkout as production-ready. Tikora never receives raw card data. Saved-card vaulting is not implemented. Migration 021 does not define creator revenue share or coin-to-cash conversion; gross gift coins are not withdrawable. Refunds, payouts and cash settlement remain separate work.


### Gifter reward boundary

The source reward screenshot displays four reward tokens but does not define reward names, level eligibility, claim conditions, fulfilment or redemption. The repository displays the supplied reward artwork but does not claim that rewards are currently claimable. These rules need a source-backed specification before a reward wallet or redemption flow is added.


## Independent event countdowns

The Home screen includes three separate countdown cards for Noticeboard, Guest Showdown and LIVE Show. Each card reads its own shared Supabase schedule row, updates every second, changes to LIVE NOW when its start time is reached, and changes to ENDED when its end time is reached. The cards show NOT SCHEDULED until a start timestamp is configured. Migration 014 supplies the shared read-only schedule table and Realtime publication. Official event dates must be entered by a trusted platform administrator; the UI does not invent dates or allow public clients to modify them.
| Fan Club and Heart Me | Authenticated Fan Club discovery, join/leave, member-only updates and chat, member roster and creator moderation, manual fan levels and perks, private community link, shared Heart Me identity and member contributions, supporter recognition and notifications (migration 018) |


### Wallet top-up activation

The checkout UI and PayPal Edge Functions are committed with migration 021. This is not an active merchant configuration: no coin package prices are seeded, and checkout cannot start until the platform sets approved package values, configures PayPal credentials and registers the webhook. PayPal hosts payment approval; Tikora does not collect card numbers, expiry dates or CVV. Saved-card storage and creator cash payouts are not implemented. See [PAYMENTS.md](PAYMENTS.md).

## Creator camera capture and audio attachments

The Create composer now provides a device-camera capture hint plus the existing image/video picker and a separate creator-owned audio attachment. Soundtracks are stored in the existing private media bucket and are signed only for viewers authorized by the linked post's owner/public/follower visibility policy. Audio is explicit-playback only and does not change `media_type`, video-gifting rules or the existing synthesized LIVE gift sounds. Migration 026 is already applied to the verified Tikora project. Camera capture depends on the target browser/WebView and device permissions; soundtrack playback is not a video mixing or export pipeline.


### Inbox controls and account reporting

Migration 029 adds RLS-protected inbox preferences and private user reports. The client stores message/call mute preferences, pin state, bubble style and alert tone per conversation; realtime direct-message inserts update the open thread and play the selected tone unless message alerts are muted. The report RPC validates the target, reason, detail length and daily rate limit. Migration 029 is already applied to the verified Tikora Supabase project; account-synced preferences and report submission use the live schema. The Community Gifts action routes to the existing Gift Gallery, and suggested creators reuse existing discovery/Co-host suggestion functionality; neither creates duplicate catalogues or creator directories.


### Direct audio and video calls

Migration 030 adds authenticated, participant-only one-to-one call records and lifecycle RPCs. Calls use unique LiveKit rooms, and the token Edge Function authorizes only the two participants; the caller may connect while ringing and the recipient may connect only after answering. The per-conversation Mute calls preference is checked in the database before a call can ring, including when the recipient is offline. The Inbox call center supports audio/video calls, answer, decline, cancel, mute microphone, camera toggle and hang-up. Native/browser push notification delivery is not configured, so incoming-call UI requires Tikora to be running. The live database already records migration 030. Production calling uses the deployed `livekit-token` Edge Function; LiveKit server secrets still need configuration and end-to-end verification. Native/browser push notification delivery is not configured.
\n\n### Platform account moderation\n\nMigration 031 extends the existing account lifecycle guard with a `banned` status. A service-role-only moderation RPC applies or lifts bans and preserves a previously deactivated state. Existing restrictive account-lifecycle policies then hide banned accounts from public profiles, posts, comments, LIVE rooms and LIVE gift activity, while explicit filters exclude them from daily creator rankings, League standings and Popular LIVE discovery. Client users cannot ban, unban or reactivate a banned account. Migration 031 is already recorded in the verified Tikora project; the service-role-only moderation RPC and restrictive policies use the live schema.\n


## Connected Supabase audit — 20 December 2026

The connected Tikora project reports `ACTIVE_HEALTHY`. The live database is provisioned; the 82 applied migration version/name pairs are reconciled with the repository. Two repository migrations remain intentionally pending and must be reviewed separately before any hosted migration.

- Canonical application schema: `public`; a separate `tikora` schema does not exist.
- Migration history: 82 applied records in Supabase and 84 timestamped repository files; two repository migrations are intentionally pending (coin-package seed and cleanup private-header follow-up). The applied version/name pairs are reconciled.
- Tables: 75 public tables; all 75 have RLS enabled (connected inventory, 2026-12-20).
- Storage: two private buckets, `tikora-media` and `tikora-replays`; current per-file limits are documented in the production activation checklist.
- Edge Functions: all 17 deployed functions report `ACTIVE`; all deployed JWT-verification flags match `supabase/config.toml`. The LiveKit token and participant-management handlers intentionally perform `auth.getUser()` validation because their gateway `verify_jwt` setting is false. Provider readiness and webhook registration remain separate requirements.
- Wallet safety: the live `wallets.coins` default and signup trigger both initialize new accounts at zero. No demo balance is issued.

### Advisor findings and treatment

- Supabase advisors currently flag six anonymously executable and 70 authenticated-executable SECURITY DEFINER functions. Do not assume all are vulnerabilities or intentional: review each function's grants, authorization checks, search_path and data exposure. Leaked-password protection is disabled and should be enabled after confirming the Auth policy. `pg_net` is installed in `public` and should be evaluated for a safe schema move.
- Twelve tables have RLS enabled but no policies: `company_departments`, `company_employee_assignments`, `company_job_titles`, `gift_combo_sessions`, `gifter_badge_admin_overrides`, `live_goal_viewer_progress`, `live_ranking_age_verification`, `live_room_viewer_activity`, `live_room_viewer_engagement_windows`, `tikora_admin_audit_log`, `wallet_sandbox_balances` and `wallet_sandbox_transactions`. Verify table grants and intended service-only access before changing policies.
- The current advisor snapshot reports 77 unused-index notices. Do not drop indexes solely on this basis; reassess after representative production traffic. The connected audit did not independently re-run the foreign-key index inventory. Reassess index usage after real workload data exists.
- Production hardening has been applied: secure Vault-backed story cleanup, a 15-minute pg_cron schedule, service-role-only internal RPCs and the private provider-health endpoint. Do not reset the hosted project or replay its existing migration history.
