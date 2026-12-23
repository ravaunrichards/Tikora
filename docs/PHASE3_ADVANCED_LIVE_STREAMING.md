# Phase 3 — Advanced LIVE Streaming Operations

## What this phase adds

This phase adds a creator-facing LIVE Control Room around Tikora's existing LiveKit broadcast and participation systems. It is additive: the existing room lifecycle, LiveKit token authorization, independent Co-Host publishers, Multi-Guest participation, battle engine and Egress recording implementation remain in place.

### Creator setup and scheduling

The LIVE Studio setup now accepts a broadcast title, description and category in addition to its existing camera/audio/gameplay, audience, quality, comments, Co-Host and replay options.

The LIVE Control Room can create a future broadcast with:
- Title, description, category and optional image cover.
- Public, followers-only or private audience.
- Local date/time converted to a server timestamp.
- Optional follower notifications and individual viewer reminder subscriptions.
- A creator-owned schedule list with a start-now action and cancellation.

A scheduled event does not request camera/microphone permission or open a LiveKit publisher. The creator starts a normal authenticated LiveKit broadcast. The selected schedule is then linked to the active room by an authenticated RPC, which carries the saved metadata forward and dispatches start notifications.

The server limits the number of future scheduled broadcasts to five for standard accounts and twenty for accounts with the current administrator-issued LIVE PRO entitlement. Events must be scheduled at least five minutes ahead and no more than ninety days ahead.

### Discovery and reminders

The LIVE discovery tab now displays upcoming scheduled public events and follower-visible events. Private events are not listed, and private schedules are excluded from broad follower notification fan-out. Viewers can opt into or remove a reminder. A server-side minute cron job sends a notification ten minutes before an event; starting a linked broadcast sends its on-air notification.

The cron schedule is installed only when pg_cron is already available and the migration role can schedule jobs. Otherwise, the authenticated schedule and reminder RPCs remain present, but production reminder dispatch requires an operator-provisioned scheduler.

### Moderation

The new live_room_moderators membership is room-scoped and intentionally separate from Co-Host and Multi-Guest publishing roles. Only the active room host appoints or removes moderators. Appointed moderators can open the Control Room for their assigned room (including private rooms), review recent chat, remove messages, pin/unpin one current room notice and review room analytics/battle history. They cannot schedule a broadcast, change its metadata or room-wide safety settings, or appoint other moderators. They do not receive camera, microphone, or LiveKit publishing permissions.

The host can configure:
- Slow mode from off through 120 seconds.
- Followers-only chat.
- Up to fifty blocked words.

A database trigger enforces room status, comment availability, audience access, follower access, slow mode and the filtered-word list on chat inserts. This is not a client-only filter. Pin/remove actions also write a room-readable moderation event that is published to Supabase Realtime; connected chat clients immediately hide removed messages and update the pinned notice without exposing deleted message bodies. Hosts, Co-Hosts, Multi-Guest participants and appointed moderators are exempt from ordinary viewer slow-mode and word filters.

### Broadcast metadata and analytics

A host can update title, description, category and a cover image while live. Cover uploads are limited to JPG, PNG and WebP, with a 4 MB cap and a creator-owned object path in the dedicated tikora-live-covers bucket.

The host and room moderators can request a server-aggregated performance snapshot containing unique viewers, currently active viewers, recorded peak concurrent viewers, total and average watch time, gift coins, gift count, chat messages, reactions, shares and broadcast duration.

Viewer counts and peak counts are derived from Tikora's authenticated heartbeat records and 90-second active window. They are not represented as LiveKit's exact provider-side real-time subscriber count. Peak concurrency snapshots are captured as heartbeats arrive, so they are an operational metric rather than a billing or ad-measurement guarantee.

The Control Room also exposes the current room's completed battle result history from the existing battle-result table. Battle invitations, team assignment, countdowns, gift scoring, Power-Ups, streak/comeback mechanics and results remain on the existing server-authoritative battle implementation.

### LIVE PRO status

The current repository implements LIVE PRO as an administrator-assigned entitlement (the canonical user_badges entry with badge_id = 'live_pro'), not a self-service paid subscription. This phase reads that entitlement and uses it for the scheduled-event quota. It does not create a checkout, subscription renewal, subscription-management or payment entitlement flow.

The Control Room makes this distinction explicit. LIVE PRO recording still relies on the existing LiveKit Egress service, a correctly configured S3-compatible Supabase Storage endpoint and credentials, the recording webhook and adequate project storage/retention limits.

## Independent multi-host model retained

The four supported independent Co-Host compositions remain:
1. Duo — Host A versus Host B.
2. Trio — Host A, Host B and Host C.
3. Squad — Host A, Host B, Host C and Host D.
4. Team 2v2 — Hosts A and B versus Hosts C and D.

Every accepted Co-Host remains an independently authenticated LiveKit publisher with separate camera/microphone tracks and participant-level controls. The live_room_moderators table does not grant publisher rights. Multi-Guest remains its own participation feature and its guest-seat limits do not include Co-Hosts.

## Database migration and rollout

Apply supabase/migrations/20261223030000_phase3_advanced_live_streaming_operations.sql to the dedicated Tikora Supabase project through the repository's normal migration review/release process.

Do not run a blind production migration push. The current production activation document already identifies pending migrations and provider-specific items; reconcile the deployed migration ledger and review the complete sequence before applying this phase.

The migration creates the new tikora-live-covers public-read bucket. Uploads are restricted to authenticated creator-owned folders and the upload client validates the 4 MB limit and permitted image types. Cover images are public display assets; do not upload private documents or sensitive information into this bucket.

The app requires the existing Supabase authenticated session and LiveKit publisher configuration. No new client-visible API secret is introduced. The reminder cron is conditional on existing pg_cron availability and privileges.

## Validation

The repository script npm run check:live-operations checks the new SQL routines, privacy boundaries, moderator/chat controls, analytics, discovery integration, shared LIVE links, responsive Control Room and the retained independent-Co-Host regression contract.

The CI workflow also runs:
- Full npm test.
- Supabase local migration reset against the repository migration sequence.
- npm run check:migrations.
- Existing Live Studio, LiveKit recording, independent Co-Host, Multi-Guest, battle and provider regression checks.
- TypeScript/Vite production build.

A green CI run validates the source and disposable local database only. It does not prove that LiveKit Egress, Supabase production secrets, pg_cron, storage quotas, Android/iOS screen capture or a real multi-device live broadcast are provider-ready. Those require authenticated production smoke tests after the reviewed migration is deployed.
