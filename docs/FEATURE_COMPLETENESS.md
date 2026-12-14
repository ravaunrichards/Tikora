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
| Creator Studio | Effects catalogue applied as live camera preview filters, sticker/text overlays on the local LIVE camera preview, Fan Club preferences/membership path, Livo preferences, camera/media selection and local video trim/soundtrack/cover selectors |
| Fan Club | Enable/disable, join preview and membership/perk schema |
| Livo | Assistant/pin-card preferences and creator shortcuts |
| LIVE room creation | Supabase room creation, audience/quality controls, LiveKit publish-token request and host mic/camera/screen-share path |
| LIVE viewer | Authenticated LIVE directory, audience-authorized subscription-only viewer tokens, host/co-host/guest publishing authorization and remote audio/video track mounting |
| Co-host | Duo/Trio/Squad/Team 2v2 host compositions persisted per room, separate invitation inbox and active roster, host-only controls, 2/3/4 total-host capacity enforcement, team assignment, host-only stage layout, realtime participant refresh and removal/disconnect endpoint (migrations 007 and 013) |
| Multi-Guest | Separate guest invitation and participant tables, 10-minute invitations, accept/decline, persisted host capacity/enable and guest-layout controls, safe capacity validation against joined guests and pending invitations, independent guest roster and stage, all nine Guest Layout reference designs, guest LiveKit publish authorization, guest leave/removal/disconnect and gift receiving (migrations 009 and 013) |
| LIVE chat | Room chat table, RLS, authenticated send, initial history load and realtime message subscription |
| Gifts and wallet | 1,687-entry reference snapshot with six price bands, name/price search, source artwork links, favourites, incremental rendering and 500-row Supabase pagination; authenticated wallet sync, atomic gift ledger, quantity/favourites, combo count, synthesized sound cues, full-stage gift celebrations and top-three LIVE gifter ranking (migrations 010 and 012 plus client audio) |
| Creator gift activity | Per-gift gross gift-coin ledger for the recipient, account summary, Realtime refresh and explicit separation from cash/withdrawable earnings (migration 010) |
| Goals and battles | Persistent goals, battle start/end RPCs, gift-driven goal/battle score triggers and realtime scoreboard |
| League | League A/B/C/D1 fragment references, daily ranking badges and leaderboard preview |
| Gifter progression | Exact 50 cumulative gift-coin thresholds from the reference (1 to 97,500,000), local sprite-sheet badges, protected XP and earned-badge records, profile progress and secure opt-in/out controls (migrations 010–011) |
| Gifter rewards | Four reference reward tokens are visible as artwork only; claim eligibility, reward definitions, fulfilment and redemption are not specified by the reference and remain unimplemented |

## Browser preview versus live service

Stories are server-backed and require migration 008 plus an authenticated Supabase session; the cleanup Edge Function must be deployed and scheduled to remove expired media objects. Multi-Guest requires migrations 009 and 013 plus the updated `livekit-token` and `manage-live-participant` Edge Functions to be deployed; Co-Host capacity, persisted enable/disable, independent host-stage rendering, removal and composition enforcement require migration 013 and `manage-live-participant`; the nine Guest Layout designs are applied to an independent Multi-Guest stage, with its layout saved separately on each room; live gift events, combo counts, creator gross gift-coin activity and the gift ledger and combo records require migration 010; exact gifter thresholds and program enrollment require migration 011; the expanded 1,687-entry catalogue requires migration 012. These migrations are committed but not applied to the connected Supabase project. Some surfaces intentionally retain local browser preview behaviour when the user has not configured Supabase or LiveKit. Effects are currently a catalogue/selection experience, not rendered camera filters. Local video selection and trim controls are not a server-side editor/export pipeline. Livo toggles are preferences, not a deployed AI voice/assistant service. Recording tabs are present, but actual recording/replay/highlight playback requires LiveKit Egress and storage.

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
13. `013_live_participation_hardening.sql`

Also required: configure Supabase URL/anon key, apply and validate RLS migrations 001–013, deploy and schedule `cleanup-expired-stories` with a server-only `STORIES_CLEANUP_SECRET`, deploy/redeploy `livekit-token` after migration 009 with server-side LiveKit secrets so viewers can subscribe and accepted Co-Host/Multi-Guest participants can publish, deploy `manage-live-participant` after migration 013 with server-side LiveKit and Supabase service-role credentials to revoke membership and disconnect removed participants, enable Realtime publication (migrations 007, 009, 010 and 011 add chat/participant/guest/gift/earning/enrollment Realtime tables), configure LiveKit Egress for recording, connect a production video-processing/effects export service, configure AI services for Livo, and onboard a payment provider for wallet top-ups, creator revenue-share policy and cash payouts.


## Current visual effects boundary

Selected effects, stickers and text overlays are now applied to the local LiveKit camera preview using browser CSS and overlay layers. These are live preview effects only: they are not a frame-by-frame render/export pipeline and may differ from the full third-party reference filter rendering.


### Gifting payment boundary

Migration 010 adds transaction-level gift-combo records and a creator gross gift-coin ledger. It does **not** set a creator revenue-share rate or coin-to-cash conversion, and gross gift coins are not withdrawable. Wallet top-ups, refunds, payouts and cash settlement remain blocked until a real payment provider and the platform's economics/compliance policy are integrated.


### Gifter reward boundary

The source reward screenshot displays four reward tokens but does not define reward names, level eligibility, claim conditions, fulfilment or redemption. The repository displays the supplied reward artwork but does not claim that rewards are currently claimable. These rules need a source-backed specification before a reward wallet or redemption flow is added.


## LIVE participation hardening added on the feature branch

Migration 013 and the manage-live-participant Edge Function extend the earlier Co-Host and Multi-Guest foundations. Co-Host capacities are enforced against the database roster and pending invitations; accepted invitations are revalidated against the room's current arrangement. Multi-Guest capacity cannot be lowered below active guests plus unexpired pending invitations. Co-Host and Multi-Guest removal now has a server-side path to revoke publishing membership and disconnect an active LiveKit identity.

This is repository implementation only. The migration still needs to be applied, the Edge Function deployed, and cross-account behaviour exercised in the configured Supabase and LiveKit projects before describing the end-to-end service as production-verified.


The stage split now follows the references: Host A/B, A/B/C, A/B/C/D and A+B vs C+D are Co-Host compositions; the nine Guest Layout diagrams are used only for Multi-Guest participants. The room's saved Multi-Guest layout does not alter the host composition.
