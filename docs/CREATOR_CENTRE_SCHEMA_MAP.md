# Creator Centre — Existing Data and Integration Map

**Branch:** `feature/creator-monetisation-centre`  
**Purpose:** Record verified existing foundations before extending Creator Centre. This is a repository-level schema review, not a live production schema attestation.

## Confirmed existing publishing foundations

The existing `MediaPublishingStudio` component already provides:
- Creator-owned draft loading and management through `post_drafts` and `post_draft_media_items`.
- Creator-owned post loading through `posts`.
- Immediate publishing and future scheduling using `posts.status`, `posts.scheduled_at` and `posts.published_at`.
- Draft publication, post visibility updates, media handling and creator playlists.
- UI counts for saved drafts, published posts and scheduled posts.

The Phase 5 migration `20261220231209_phase5_media_publishing.sql` adds/uses:
- `posts.status`, `scheduled_at` and `published_at`.
- `post_media_items`, `post_drafts`, `post_draft_media_items`.
- `creator_playlists` and `creator_playlist_items`.
- `private.publish_due_tikora_posts()`, a database-owned function that publishes due scheduled posts.
- A cron job named `tikora-publish-scheduled-posts`.
- Audience-aware policies intended to prevent scheduled content and supporting media from being exposed before publication.

**Integration decision:** Creator Centre should deep-link into the existing Publishing Studio and report its real draft/published/scheduled counts. Do not add a second scheduler or duplicate content tables.

## Confirmed existing post engagement foundations

The Phase 6 discovery migration `20261220233057_phase6_discovery_ranking_engine.sql` establishes:
- `post_view_events`, with daily per-user/per-post aggregates, `watch_ms`, `completed`, `view_count` and timestamps.
- `record_tikora_post_view(uuid, integer, boolean)` as the server-side view recording operation.
- Existing post engagement sources in `post_likes`, `comments`, `post_reposts` and `post_view_events`.

The follow-up `20261220233400_phase6_view_signal_integrity.sql` revokes direct client INSERT/UPDATE on `post_view_events`; authenticated users retain SELECT access only to their own view-history rows. The server-side recording function bounds accepted watch-time updates.

**Analytics security consequence:** a creator dashboard must not query `post_view_events` directly and present the result as creator-wide views or watch time. Under the current RLS policy, it can only see the signed-in viewer's own rows. Creator-wide analytics require a narrowly scoped, authenticated, creator-owned reporting RPC (or equivalent server-side endpoint) that aggregates only the caller's own published posts. The function must not accept an arbitrary creator ID as authority, must validate `auth.uid()`, and must return only aggregate metrics for content owned by that caller.

## Confirmed gift reporting foundations

The Phase 11 dashboard currently uses:
- Existing LIVE gift totals supplied by the application.
- Existing `get_tikora_video_gift_summary()` RPC for video-gift totals.
- Existing creator gross-gift tracking from `creator_gift_earnings`.

The Phase 11 UI correctly labels these as gross gift coins/activity, not cash earnings or withdrawable money. The underlying gift ledger records gross gift coins and settlement status; it does not, by itself, establish a creator cash conversion rate or payable cash balance.

## Creator-owned aggregate analytics implementation

Migration `20261223100000_phase11_creator_analytics_reporting.sql` adds two authenticated aggregate-only RPCs:
- `get_tikora_creator_post_analytics(days)` returns daily published-post counts, accepted view events, daily unique post viewers, watch seconds, likes, comments and reposts for posts owned by `auth.uid()`. The requested window is clamped to 1–90 days.
- `get_tikora_creator_live_analytics(days)` returns daily host LIVE session counts, viewer sessions (one viewer per room) and watch seconds for rooms owned by `auth.uid()`. The requested window is clamped to 1–90 days.

Both functions are `SECURITY DEFINER` with an empty search path and `row_security = off`, require the authenticated caller identity, accept no arbitrary creator/user ID, revoke execution from `PUBLIC` and `anon`, and grant execution only to `authenticated`. The LIVE viewer-activity table remains service-role-only; no viewer identities are returned.

The Creator Centre now requests these reports for the last 30 days and presents aggregate counts and watch hours. If the migration is not deployed, the UI explicitly reports that analytics are unavailable instead of displaying fabricated zeros.

**Known limitations:** post unique viewers are daily unique counts and must not be summed as unique people over the full period. LIVE viewer sessions count one viewer per room and can count the same person across different rooms. The source schema does not provide historical peak concurrent viewer counts or demographic/geographic attributes; these are not displayed. LIVE history depends on retained `live_rooms` and activity rows.

## Not confirmed as operational by this review

This review does not establish production-ready implementations for:
- Creator-wide audience demographics or geography.
- Cash-denominated creator earnings or a withdrawable balance.
- Paid subscription billing and settlement.
- Advertising revenue-share settlement.
- Brand campaign settlement.
- Payout onboarding, regional provider support or cash transfers.
- Finalized programme eligibility or legal/compliance approval.

Keep those programme states unavailable until their real data sources, authorization, provider flows, commercial terms and end-to-end tests are implemented and verified.

## Safe next implementation sequence

1. Integrate Creator Centre with the existing Publishing Studio; do not duplicate publishing or scheduling.
2. Run `supabase/tests/phase_11_creator_analytics_security.sql` against a disposable Supabase database to verify function metadata, execution grants and service-only LIVE activity access.
3. Add authenticated fixture-based tests proving one creator cannot retrieve another creator's metrics.
4. Add genuine audience demographics and peak LIVE concurrency only after the platform collects those signals with appropriate consent, retention and privacy controls.
5. Reconcile the documented production migration-history state and obtain a reviewed release plan before applying any hosted schema change.
6. Keep the PR draft until typecheck, build, focused tests, RLS/security tests and end-to-end checks pass.
