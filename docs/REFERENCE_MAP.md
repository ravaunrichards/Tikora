# Tikora: complete reference-to-product map

## Source inventory

Both repositories are kept separate and untouched.

| Source | Assets | Size | Tikora integration |
| --- | ---: | ---: | --- |
| [Reference](https://github.com/ravaunrichards/Reference) | 519 screenshots | 127.1 MB | Permanent product walkthroughs and creator interaction references |
| [Temporary-Reference](https://github.com/ravaunrichards/Temporary-Reference) | 1,150 files | 393.6 MB | Temporary screenshots, cropped feature references, layouts, badges, gifts, league and avatar assets |
| **Total** | **1,669 assets** | **520.7 MB** | Indexed in `public/reference-manifest.json` and searchable in Creator Studio → Reference Vault |

The manifest stores each file's source repository, relative path, category, name, size and original GitHub/raw URL. Images load on demand from their original source repositories. Tikora does not create a second 520 MB copy in its Git history.

## Feature coverage map

| Reference collection / workflow | Tikora destination |
| --- | --- |
| LIVE setup, practice mode, LIVE controls, goals, creator stats and settings | LIVE Studio modal and room controls |
| Livo LIVE assistant and pin-card preference | Creator Studio → Livo assistant |
| Co-host FAQs, friend suggestions, quick invites, suggested creators and region/type preferences | LIVE room → Co-host invitation flow and preference data foundation |
| Host A vs Host B; Host A/B/C; Host A/B/C/D; Hosts A & B vs C & D | Co-host-only host composition selector |
| Co-host and battle screenshots (11 captures) | Creator Studio → Reference Vault; host discovery, invitations, composition and battle workflow references |
| Guest layouts (nine layouts, each supplied as PNG crop + JPG source) | Multi-Guest-only layout picker and independent guest stage |
| Multi-Guest invitations, guest roster and capacity | LIVE room → separate Multi-Guest invitation and participant workflow |
| Side-by-side, fixed/fluid grid, fixed/fluid panel, full-screen, roundtable and spotlight | Multi-Guest stage layout selector |
| Battle score strips, team assignment, victory lap, gifts and top-gifter recognition | LIVE room → Battle and gift tray |
| Audio-only LIVE | LIVE Studio format selector and audio-only room stage |
| Gift catalogue and coin values | LIVE room → Send a gift |
| Fan Club, fan badges, level milestones and supporter perks | Creator Studio → Fan Club |
| Gifter progression 1–50, badge sheets and reward groups | Profile → exact threshold-based badge gallery and Gifter Level Up Program opt-in/out |
| League A fragment rules and examples | League screen and rank-fragment explainer |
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
- Co-host means multiple distinct on-screen hosts sharing one LIVE room. It is not labelled as guest seats or Multi-Guest mode.
- Multi-Guest has separate invitation records, capacity, participants, stage layout and roster. A guest cannot also occupy a Co-host role in the same room.
- Guest layout state is stored in `live_rooms.layout`; host composition is stored independently in `live_rooms.cohost_format`.
- The Reference Vault makes every source image discoverable by repository, collection and search.
- Effects, stickers, local preferences, notifications and sample recordings are browser-preview workflows. Real camera filters, media editing/export, cross-user notifications, AI voice assistance, recording playback and Fan Club transactions need production services.
- Gift coins, follower counts, league scores, activity notices and recording rows shown in preview are not live account data or real money.

## Backend persistence and external service requirements

Apply Supabase migrations `001` through `012` in order. Migrations 001–011 cover the core social and LIVE features, Co-host format, Multi-Guest tables and invitations, gifting, battles and creator services. Migration 013 adds explicit Co-host leave/removal RPCs.
The updated `livekit-token` Edge Function must also be deployed to enforce role-specific host removal and LiveKit disconnection. Migration and function files are committed in Tikora but are not automatically applied or deployed to the connected Supabase project.

- Multi-Guest requires migration 009 and the updated `livekit-token` Edge Function.
- Co-host self-leave and host-initiated removal require migration 013 and the updated `livekit-token` Edge Function.
- LiveKit server credentials remain server-side.
- Stories requires migration 008 plus the scheduled `cleanup-expired-stories` Edge Function and server-only cleanup secret.
- Recording/replay/highlights require LiveKit Egress and private storage.
- Payment onboarding, webhook verification, refund/chargeback handling, and legal/compliance work are still required for wallet top-ups and creator cash payouts.

See [LIVE participation reference map](LIVE_PARTICIPATION_REFERENCE_MAP.md) for the complete 18-layout and 11-Co-host screenshot inventory.
