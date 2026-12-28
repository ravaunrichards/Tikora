# StreamBay native TIKORA integration

## Current integration slice

StreamBay is registered as a first-class, immersive TIKORA screen at `streambay`. It is available in the Live & Entertainment feature directory and requires the existing authenticated TIKORA session.

The native screen:
- Reads published, public video posts from `public.posts` (`status=published`, `visibility=public`, `media_type=video`).
- Resolves creator names and avatars through `public.profiles`.
- Reads optional image thumbnails from `public.post_media_items`.
- Requests one-hour signed playback and thumbnail URLs from the existing private `tikora-media` Storage bucket.
- Separates `short_video` posts into the Shorts tab, with search across video captions and creator names.
- Opens a native player with controls; playback is user initiated and records starts/completions through TIKORA's existing aggregate-only `record_tikora_post_view` RPC.
- Uses existing `post_likes`, `post_bookmarks`, `post_reposts`, and `comments` tables for authenticated engagement; actions inherit existing TIKORA RLS and moderation/account checks.
- Resolves the canonical avatar path through signed URLs instead of assuming a public avatar URL.
- Sends publishing to the existing TIKORA Creator Studio and Go LIVE to the existing LIVE flow.

## Systems deliberately reused

| Concern | Existing TIKORA source |
|---|---|
| Identity and session | Canonical Supabase Auth session passed from `src/App.tsx` |
| Creator identity | `public.profiles` |
| Published videos | `public.posts` and `public.post_media_items` |
| Private media | Existing `tikora-media` bucket and signed URLs |
| Creator collections | `public.creator_playlists` and `public.creator_playlist_items`, already used by `MediaPublishingStudio` |
| Creator publishing | Existing `MediaPublishingStudio` via Creator Studio |
| Media processing | Existing `media_processing_jobs` and deployed FFmpeg media worker |
| Interactive LIVE | Existing TIKORA LIVE / LiveKit path |
| Coins and monetization | Existing TIKORA Wallet, gift and Merchant & Payments systems |

No new user table, profile system, storage bucket, playlist schema, wallet, payment processor, LiveKit project, or production migration is introduced by this integration slice.

## Scope and known limitations

This is a native TIKORA discovery and playback surface, not the complete standalone StreamBay service. The screen intentionally does not invent view counts, likes, recommendations, subscriptions, licensing rights, or revenue metrics. It shows public published videos only; private/follower-gated posts remain governed by TIKORA policies and are excluded from this public surface.

The existing media worker creates an MP4 rendition. It is not a multi-bitrate HLS/DASH packaging and global CDN delivery pipeline. Movies/series licensing, StreamBay-specific distribution rights, live broadcast ingest at global scale, dedicated moderation workflows, and creator monetization rules remain separate product work. Existing TIKORA licensed-music, creator-media, moderation, wallet and LIVE systems remain authoritative until additional product requirements are designed and verified.

## Security boundaries

The component uses the signed-in Supabase client passed by TIKORA. It never uses a service-role key, stores credentials, makes public buckets, or bypasses database/storage RLS. Signed media URLs are requested only after the authenticated query returns rows. If signed playback cannot be created, the item is omitted rather than exposing an unverified path.

## Production release boundary

This branch is a proposal. It must pass the TIKORA build and relevant regression checks and be reviewed/merged before any production auto-deploy. No production database migration, Edge Function deployment, Render service change, or production deployment was performed as part of this integration slice.
