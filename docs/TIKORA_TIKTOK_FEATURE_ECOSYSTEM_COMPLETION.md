# TIKORA — Complete Social Video & Creator Ecosystem

**Execution branch:** `feature/tikora-complete-social-ecosystem`  
**Base:** `main`  
**Status:** Phase 2 scope and acceptance contract; implementation remains in progress.  
**Rule:** Preserve working product behaviour. Do not replace the application, fabricate activity, expose provider secrets, or claim a feature is production-ready based only on UI/code presence.

## 1. Product objective

Complete a first-party TIKORA social video ecosystem with the breadth of TikTok's major user, creator, business, commerce, LIVE and safety capabilities while retaining TIKORA's own identity. Deliver the same core product across responsive web and Capacitor mobile clients, backed by authenticated Supabase services and provider integrations where required.

This is functional parity, not a pixel-for-pixel copy of another company's branding, assets, proprietary recommendation model, or interface.

## 2. Verified baseline

The inspected `main` branch already contains meaningful foundations:

- For You, Following, Friends, Explore and Trending discovery tabs; topic/region preferences; view events; recommendation feedback; server-side discovery ranking.
- Photo/video/text publishing, Stories, creator profiles, follows, likes, comments, reposts, bookmarks, hashtags, mentions and sharing.
- Inbox and group messaging, notification/activity surfaces, participant-scoped calls.
- Creator Studio, photo/video editor, audio picker/library, effects and templates.
- LIVE rooms, co-host, Multi-Guest, battles, goals, rankings, gifts and recording controls.
- Fan Clubs, wallet, coin packages, promotional coins, verification, moderation and account controls.
- Business Center/Suite, Promote planning, MeetWave, Screen Time, Android/Capacitor and PWA/web delivery.

These entries are baseline evidence only. They do not prove every user journey is reliable or that external providers are configured.

### Known incomplete or unproven boundaries

- Promote is a local planning workflow, not a live ad auction, campaign delivery or billing system.
- Creator cash conversion, revenue-share accounting, tax/KYC and payouts are not enabled.
- Fan Club/member perks are not recurring paid subscriptions.
- Push delivery and complete notification preference delivery are not configured.
- Recommendation personalization needs end-to-end relevance, cold-start, diversity, safety and feedback validation.
- Video editing has browser-side preview/recording foundations; full reliable rendered export, transitions, audio mixing, licensed-track rights enforcement and device compatibility need completion.
- Production LIVE recording requires verified Egress and storage credentials.
- iOS signing/distribution and broad real-device acceptance are not evidenced.
- Product schema/migration lineage must be reconciled against the connected production project before any production DDL or Edge Function rollout.

## 3. Work packages and delivery order

### P0 — Baseline, security and compatibility gates

1. Freeze a verified mainline commit and map existing screens, routes, tables, RPCs, Edge Functions and providers to the capabilities below.
2. Build an automated feature-contract inventory so every capability is marked `implemented-and-tested`, `implemented-unverified`, `partial`, `missing`, or `blocked-by-provider/policy`.
3. Reconcile repository migrations and deployed schema/function source without applying changes to production during discovery.
4. Ensure all privileged credentials remain server-side; audit generated web bundles for leaked secrets.
5. Validate RLS, private-account visibility, blocks, age/parental rules, moderation, consent, data export/deletion and audit trails.

**Exit:** reproducible baseline; no unresolved critical authorization defect; no production schema mutation without reviewed lineage and rollback plan.

### P1 — Feed, discovery and creator graph

- For You: relevance ranking from explicit interests and permitted behavioural signals; cold-start fallback; recency; creator/content diversity; language/region controls; repeat suppression; negative feedback; blocked/muted creator exclusions; safety eligibility; explainable preference controls.
- Following and Friends: correct relationship semantics, privacy enforcement, stable pagination and real-time refresh.
- Explore/Search/Trending: people, posts, topics, sounds, hashtags, LIVE and product search; typo-tolerant queries; trending windows and abuse-resistant aggregation.
- Social graph: follow requests for private accounts, friends/mutuals, suggested accounts, close friends and relationship controls.
- Feed instrumentation: impressions, qualified views, watch duration/completion, skips, likes, comments, shares, saves, follows and hides with deduplication and abuse resistance.

**Exit:** integration tests for every feed, privacy/blocks, deterministic pagination, feedback persistence, ranking quality telemetry and no sample data in production.

### P2 — Publishing, media creation and playback

- Video lengths/aspect ratios, drafts, scheduled publishing, cover selection, captions, alt text, audience, comment controls, duet/stitch/remix permissions, downloads and watermark preferences.
- Photo posts, carousels, Stories, text posts, playlists and collections.
- Capture: camera/microphone permissions, front/back camera, timer, speed, pause/resume, multi-clip capture and reliable lifecycle cleanup.
- Editing: trim/split/reorder, crop, transitions, filters/effects, text/stickers, keyframes where supported, voiceover, licensed sound mix, volume/ducking, captions, templates and rendered export.
- Media pipeline: resumable uploads, server validation/transcoding, thumbnails, adaptive playback, CDN/cache, failed-upload recovery, copyright/takedown states and storage lifecycle.
- Accessibility: captions, keyboard/screen-reader controls, reduced motion, contrast and touch targets.

**Exit:** actual exported media is playable on supported web/iOS/Android devices; no preview-only feature is labelled as rendered output; upload/playback tests cover interrupted networks and large files.

### P3 — Engagement, messaging and notifications

- Threaded comments/replies, reactions, pinned comments, creator filters, moderation actions and report flows.
- Likes, reposts, shares, saves, collections, playlists, mentions, hashtags and link previews.
- One-to-one/group DMs, message requests, read/delivery state, typing/presence, attachments, voice notes, calls, block/report and end-to-end encryption assessment.
- In-app activity centre plus push delivery, deep links, per-category preferences, quiet hours and device registration.

**Exit:** multi-account tests for delivery, privacy, blocked users, message retention, notification dedupe and real device push.

### P4 — Creator ecosystem and monetization

- Creator Studio: drafts, publishing calendar, content library, analytics, audience insights, LIVE analytics, moderation inbox and collaboration.
- Creator/business profiles, verification workflow, branded content disclosures and professional account tools.
- Membership/subscription plans, entitlements, recurring billing, cancellation, renewals, grace periods, refunds and chargebacks.
- Creator earnings ledger, revenue-share rules, eligibility, KYC/tax checks, payout accounts, payout holds, statements and reconciliation.
- Gifts, tips, campaigns, affiliate attribution and creator marketplace.

**Exit:** immutable financial ledger; idempotent webhook processing; sandbox-to-live provider certification; refunds/reversals/reconciliation; policy and jurisdiction review. No cash-out claims before real payout rails pass.

### P5 — Advertising, commerce and marketplace

- Ads manager: campaign objectives, creatives, targeting, budget/bid, pacing, frequency caps, placements, review, delivery, reporting and advertiser billing.
- Clearly labelled sponsored content, brand-safety controls, age/region exclusions and user ad preferences.
- Shop/catalogue, product detail, seller onboarding, inventory, variants, shipping/tax, checkout, orders, returns/refunds, disputes and seller payouts.
- Affiliate storefronts, creator product tagging, attribution windows and disclosure controls.

**Exit:** end-to-end sandbox transactions, order/payment reconciliation, seller controls, fraud checks and legal/privacy review. A local campaign draft is not a delivered advertisement.

### P6 — LIVE, community and events

- Complete LIVE creation, discovery, host/guest/viewer lifecycle, co-host, multi-guest, battles, chat, gifts, moderation, goals, replay/highlights/clips and stable reconnect.
- Events, scheduled lives, challenges, hashtag campaigns, community hubs and achievement systems.
- Real-time quality telemetry, moderation controls, recording consent and storage lifecycle.

**Exit:** multi-device host/viewer/guest tests, reconnect and handoff tests, provider health, recording/playback proof and abuse/moderation scenarios.

### P7 — Trust, safety, privacy and wellbeing

- Report/block/mute/restrict, comment filters, spam/scam detection, impersonation/copyright reporting and appeal workflows.
- Human moderation queues, evidence retention, enforcement history and transparent notices.
- Age-appropriate experiences, parental controls, restricted modes, screen-time limits, break/sleep reminders and wellbeing controls.
- Account security, passkeys/MFA, session/device management, suspicious login alerts, privacy exports and deletion.
- Accessibility and localization across all critical journeys.

**Exit:** abuse-case testing, least-privilege authorization, account lifecycle tests, accessibility audit and documented escalation/appeal policy.

### P8 — Universal delivery and production readiness

- Responsive web/PWA, Android and iOS clients; native share/deep links, permissions, upload backgrounding and platform-specific media behaviour.
- Performance budgets, CDN/media cost controls, observability, SLOs, backups, disaster recovery and incident runbooks.
- Cross-browser/device acceptance, security testing, load testing, migration replay in disposable environments and provider certification.
- Rollout flags, staged release, rollback plans and support readiness.

**Exit:** release checklist passed with evidence per platform and provider. Anything not tested stays explicitly marked unverified.

## 4. Required engineering contracts

- **No fake completion:** demo fixtures, mock payments, local-only drafts and preview-only effects must be labelled and disabled as production data.
- **No unsafe production migrations:** production schema history and source must be reconciled first; never reset or blindly push.
- **No secret leakage:** service-role keys, provider secrets, webhook secrets and management tokens must never use browser-exposed `VITE_*` variables.
- **Privacy first:** private profiles, blocked users, message access, age restrictions and audience visibility must be enforced in database/API layers, not only in UI.
- **Financial correctness:** ledger entries are immutable, webhook events idempotent, reversals explicit, and balances derived/validated server-side.
- **Media rights:** only assets with documented usage rights can be enabled for the relevant territory, account type and commercial use.
- **Feature parity:** preserve TIKORA branding and accessibility; implement equivalent user capabilities without copying proprietary assets or protected branding.
- **Traceability:** every work package includes migration/source references, tests, CI evidence, operational prerequisites and rollback notes.

## 5. Feature acceptance matrix

| Capability | Baseline status | Required proof |
|---|---|---|
| For You / Following / Friends | Existing implementation; personalization validation outstanding | relevance, privacy, pagination, feedback tests |
| Explore / Search / Trending | Existing discovery surfaces | search quality, trending abuse controls |
| Video/photo/text/Stories | Existing publishing foundations | upload, render, playback and audience tests |
| Editing/effects/transitions/audio | Partial | exported output and device matrix |
| Engagement/social graph | Existing foundations | multi-account privacy and consistency tests |
| Messaging/calls | Existing foundations | delivery, attachment, call and block tests |
| Notifications/push | Partial | real-device push delivery |
| Creator Studio/analytics | Partial | real persisted analytics and creator workflows |
| Ads/Promote | Planner only | live campaign delivery and billing |
| Shops/marketplace | Not evidenced as complete | buyer/seller transaction lifecycle |
| Subscriptions/payouts | Not enabled | recurring billing, ledger and payout certification |
| LIVE/community/events | Extensive foundations | provider-backed multi-device acceptance |
| Moderation/privacy/security | Existing foundations; audit gaps remain | adversarial, RLS and appeal tests |
| Accessibility/wellbeing | Partial foundations | accessibility and device acceptance |
| Android/web/iOS | Web/Android foundations; iOS unverified | signed builds and platform acceptance |

## 6. Delivery reporting format

For each work package, report:
- files and services changed;
- schema/RPC/Edge Function changes and exact migration lineage;
- tests run and their actual results;
- CI/deployment/provider evidence;
- unresolved failures and external prerequisites;
- rollback/recovery plan;
- status: **PASS**, **FAIL**, **PARTIAL**, **NOT TESTED**, or **BLOCKED**.

Do not merge a feature that weakens privacy, financial integrity, or a working core journey merely to clear a checklist. Do not declare the ecosystem complete until every acceptance row has evidence.


## Verified implementation checkpoint — 23 December 2026

The current delivery branch is synchronized with the latest `main` baseline before review. The following scoped changes are implemented in this delivery increment:

- The discovery preference now clearly describes its scope across recommendations.
- The server-side For You ranking migration gates followed-creator, mutual-friend, previously-liked, previously-watched and topic-affinity multipliers behind the viewer's personalization preference. Aggregate popularity, freshness, privacy, blocking, negative-feedback and suspicious-engagement protections remain active.
- The creator video editor renders selectable zoom, slide and center-wipe transitions into the exported video and assigns defaults through the creator, cinematic and story templates.
- The CI source assertion was updated to verify the new destination geometry used by the transition renderer.

The migration remains source-only pending disposable migration replay and production migration-lineage review. No hosted database, provider credentials or production services are modified by this checkpoint.

### Discovery engagement slice

The DiscoveryHub For You, Following, Friends, Explore, Trending and Search cards now expose authenticated Like, Save/Bookmark, Repost, Share and Comment actions. Viewer reaction/bookmark/repost state is hydrated in three batched queries per page rather than issuing one set of requests per card. Mutations persist through the existing Supabase tables and rely on their RLS policies; visible counts/state update only after successful writes. Comment text is limited to 2,000 characters, and the action controls have narrow-screen styling. Regression coverage is in `tests/discovery-feed-actions.test.mjs`.
