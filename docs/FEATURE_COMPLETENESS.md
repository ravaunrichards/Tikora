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
| Reference Vault | Search, source/category filters, lazy thumbnails and original-file links for all 1,669 assets |
| Stories | Authenticated photo/video story publishing, public/follower audience rules, story viewer, view records and server-enforced 24-hour expiry (migration 008) |
| Creator feed | Feed, text/image/video post preview, audience options, like/comment/repost/bookmark/share actions |
| Comments | Persisted post comments, attachment images, emoji and creator-mention picker |
| Creator identity | Supabase Auth flow, profile editing, private avatar upload and signed avatar URL |
| Creator directory | Supabase creator profile lookup, local fallback for preview |
| Inbox | Search, conversation list, persisted direct messages, message read-state updates |
| Notifications | Read/unread view, Supabase notification records and database triggers |
| Creator Studio | Effects catalogue applied as live camera preview filters, sticker/text overlays on the local LIVE camera preview, Fan Club management entry, Livo preferences, camera/media selection and local video trim/soundtrack/cover selectors |
| Fan Club | Authenticated directory, creator-owned club creation/settings, join/leave, member-only text updates and realtime chat, member roster and moderation, creator-assigned Fan Club levels, creator-managed perks with level eligibility, protected private community link, shared Heart Me identity/member contributions, optional LIVE-gift top-supporter ranking and database-enforced notifications/access controls (migration 014) |
| Livo | Assistant/pin-card preferences and creator shortcuts |
| LIVE room creation | Supabase room creation, audience/quality controls, LiveKit publish-token request and host mic/camera/screen-share path |
| LIVE viewer | Authenticated LIVE directory, audience-authorized subscription-only viewer tokens, host/co-host/guest publishing authorization and remote audio/video track mounting |
| Co-host | Duo/Trio/Squad/Team 2v2 arrangements persisted per room, discovery tabs/filters, invitation send/accept/decline RPCs, realtime participant refresh and server-side composition-limit enforcement |
| Multi-Guest | Separate guest invitation and participant tables, 10-minute invitations, accept/decline, host capacity/enable controls, independent guest roster, guest LiveKit publish authorization, guest leave/removal and gift receiving (migration 009). Co-host participant records and permissions remain separate. |
| Guest layouts | All nine source-backed arrangements have distinct responsive stage geometry: Side by Side, Fixed Grid, Fluid Grid, Fixed Panel, Fluid Panel, Full Screen, Roundtable 1, Roundtable 2 and Spotlight. Full Screen keeps other participants in a filmstrip; participants exceeding a layout's main slots remain visible in an overflow filmstrip. LiveKit remote camera tracks mount inside their participant tiles, and empty guest slots open the Multi-Guest invitation manager. |
| LIVE chat | Room chat table, RLS, authenticated send, initial history load and realtime message subscription |
| Gifts and wallet | 1,687-entry reference snapshot with six price bands, name/price search, source artwork links, favourites, incremental rendering and 500-row Supabase pagination; authenticated wallet sync, atomic gift ledger, quantity/favourites, combo count, synthesized sound cues, full-stage gift celebrations and top-three LIVE gifter ranking (migrations 010 and 012 plus client audio) |
| Creator gift activity | Per-gift gross gift-coin ledger for the recipient, account summary, Realtime refresh and explicit separation from cash/withdrawable earnings (migration 010) |
| Goals and battles | Persistent goals, battle start/end RPCs, gift-driven goal/battle score triggers and realtime scoreboard |
| League | League A/B/C/D1 fragment references, daily ranking badges and leaderboard preview |
| Gifter progression | Exact 50 cumulative gift-coin thresholds (1 to 97,500,000), all numbered badges, six reference divisions I–VI, per-level threshold labels, division progress/status, protected XP and earned-badge records, profile progress and secure opt-in/out controls (migrations 010–011) |
| Gifter rewards | Four reference reward tokens are visible as artwork only; claim eligibility, reward definitions, fulfilment and redemption are not specified by the reference and remain unimplemented |

## Gifter Badge progression

The Profile → Gifter Progression area presents the full 50-level badge collection, all six reference divisions (I: 1–9, II: 10–19, III: 20–29, IV: 30–39, V: 40–49 and VI: 50+), each division's locked/current/complete state and the exact cumulative gift-coin threshold for every individual badge. See [GIFTER_BADGE_PROGRESSION.md](GIFTER_BADGE_PROGRESSION.md) for the complete level table and program rules.

## Fan Club delivery boundary

Migration 014 adds the secure Fan Club community tables, directory and top-supporter RPCs, member/owner RLS policies, notifications for joins, creator updates and Heart Me invitations, and a Realtime publication for chat. The UI supports discover/join/leave, members-only text updates and chat, member roster moderation, creator settings, private community links, creator-assigned levels, custom perk milestones and a shared Heart Me with one contribution per member. Top Supporters ranks current members by LIVE gifts sent to the creator. Fan Club levels are not calculated from gifter activity.

Fan Club levels use the existing fan_level field and are manually assigned by the club creator; they remain separate from the Gifter Level Up Program. LIVE gifts sent by a current member to the creator are aggregated for optional Top Supporters recognition, but gift coins and gifter XP do not change Fan Club levels. Membership is free in this version; paid memberships, recurring billing, coin deductions, creator revenue share and cash payouts remain disabled pending provider integration and approved business rules. Migration 014 is committed but has not been applied to the connected Supabase project.

## Browser preview versus live service

Stories are server-backed and require migration 008 plus an authenticated Supabase session; the cleanup Edge Function must be deployed and scheduled to remove expired media objects. Multi-Guest requires migration 009 and the updated `livekit-token` Edge Function to be deployed; live gift events, combo counts, creator gross gift-coin activity and the gift ledger and combo records require migration 010; exact gifter thresholds and program enrollment require migration 011; the expanded 1,687-entry catalogue requires migration 012. Migrations 001–014 are committed but have not been applied to the connected Supabase project. Some surfaces intentionally retain local browser preview behaviour when the user has not configured Supabase or LiveKit. Effects are currently a catalogue/selection experience, not rendered camera filters. Local video selection and trim controls are not a server-side editor/export pipeline. Livo toggles are preferences, not a deployed AI voice/assistant service. Recording tabs are present, but actual recording/replay/highlight playback requires LiveKit Egress and storage.

## Database and deployment prerequisites

The following migrations are committed, but they have **not** been applied to the user's Supabase project by this repository operation:

1. `001_tikora_core.sql`
2. `002_live_room_access_hardening.sql`
3. `003_creator_studio_and_community.sql`
4. `004_social_interactions_and_media.sql`
5. `005_activity_notifications_and_profile_media.sql`
6. `006_live_battles_and_goals.sql`
7. `007_live_chat_and_cohost_formats.sql`
8. `008_creator_stories.sql`
9. `009_live_multi_guest.sql`
10. `010_live_gifting_ledger.sql`
11. `011_gifter_level_program.sql`
12. `012_live_gift_reference_catalogue.sql`
13. `013_scheduled_feature_countdowns.sql`
14. `014_fan_club_community.sql`

Also required: configure Supabase URL/anon key, apply and validate RLS migrations 001–014, deploy and schedule `cleanup-expired-stories` with a server-only `STORIES_CLEANUP_SECRET`, deploy/redeploy `livekit-token` after migration 009 with server-side LiveKit secrets so viewers can subscribe and accepted Multi-Guest participants can publish, enable Realtime publication (migrations 007, 009, 010 and 011 add chat/participant/guest/gift/earning/enrollment Realtime tables), configure LiveKit Egress for recording, connect a production video-processing/effects export service, configure AI services for Livo, and onboard a payment provider for wallet top-ups, creator revenue-share policy and cash payouts.


## Current visual effects boundary

Selected effects, stickers and text overlays are now applied to the local LiveKit camera preview using browser CSS and overlay layers. These are live preview effects only: they are not a frame-by-frame render/export pipeline and may differ from the full third-party reference filter rendering.


### Gifting payment boundary

Migration 010 adds transaction-level gift-combo records and a creator gross gift-coin ledger. It does **not** set a creator revenue-share rate or coin-to-cash conversion, and gross gift coins are not withdrawable. Wallet top-ups, refunds, payouts and cash settlement remain blocked until a real payment provider and the platform's economics/compliance policy are integrated.


### Gifter reward boundary

The source reward screenshot displays four reward tokens but does not define reward names, level eligibility, claim conditions, fulfilment or redemption. The repository displays the supplied reward artwork but does not claim that rewards are currently claimable. These rules need a source-backed specification before a reward wallet or redemption flow is added.


## Independent event countdowns

The Home screen includes three separate countdown cards for Noticeboard, Guest Showdown and LIVE Show. Each card reads its own shared Supabase schedule row, updates every second, changes to LIVE NOW when its start time is reached, and changes to ENDED when its end time is reached. The cards show NOT SCHEDULED until a start timestamp is configured. Migration 013 supplies the shared read-only schedule table and Realtime publication. Official event dates must be entered by a trusted platform administrator; the UI does not invent dates or allow public clients to modify them.
