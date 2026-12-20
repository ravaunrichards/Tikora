# Tikora — Universal Social Network Architecture Blueprint

**Phase:** 2 — Complete Architecture & Database Engineering  
**Status:** Architecture baseline; no production schema or service changes performed  
**Repository baseline:** \`ravaunrichards/Tikora\`, branch \`repair/security-provider-config\`  
**Database baseline:** Supabase project \`wqakxkumflxptmhwktoz\`

## 1. Executive architecture decision

Tikora already has a substantial working architecture. Phase 2 therefore establishes a **reuse-first, modular architecture**, not a replacement platform and not a new set of duplicate services.

- **Web client:** React 19 + TypeScript + Vite.
- **Mobile:** Capacitor 9 Android wrapper around the same client, with native bridges introduced only where browser APIs are insufficient.
- **Identity, relational data, authorization, realtime and object storage:** Supabase Auth, PostgreSQL, RLS, Realtime and Storage.
- **LIVE media transport:** LiveKit. Supabase issues short-lived, room-scoped publisher/subscriber tokens; LiveKit carries audio/video. Database rows remain the source of truth for room membership and platform permissions.
- **Payments:** PayPal hosted checkout; Supabase Edge Functions validate orders/webhooks; PostgreSQL wallet ledger performs atomic, idempotent credit.
- **Backend transition:** Existing Supabase Edge Functions are the current authoritative server boundary. The API gateway abstraction in \`src/lib/api.ts\` is feature-flagged and preserves direct Edge Function / Supabase paths when disabled. Render services exist, but their deployed branch alignment and ownership must be reconciled before routing production traffic through them.
- **No new database tables are approved by this phase.** The live database already has 75 public tables, 88 applied migrations, RLS enabled on all 75 tables, and a large set of existing feature-specific relationships. Add structures only after a column-level and RPC-level gap analysis proves they are missing.

## 2. Existing architecture verified

### 2.1 Runtime and integration inventory

| Layer | Existing implementation | Architecture responsibility |
|---|---|---|
| Web UI | React 19, TypeScript 7, Vite 8 | Screens, navigation, client state, accessible responsive UI |
| Android | Capacitor 9, Android project and Gradle pipeline | Native packaging, permissions, push/deep links and native capability bridges |
| Data client | \`src/lib/supabase.ts\`, typed Supabase JS client | Auth session, typed Postgres access, Storage, Realtime and Edge Function invocation |
| API adapter | \`src/lib/api.ts\` | Single client adapter; gateway optional via \`VITE_TIKORA_API_ENABLED\` and \`VITE_TIKORA_API_URL\` |
| LIVE client | \`src/lib/livekit.ts\` and \`livekit-client\` | LiveKit room connection, camera/mic/screen publishing and participant media |
| Database | Supabase PostgreSQL, 75 public tables | Durable state, constraints, relationships, RLS and transactional RPCs |
| Serverless backend | 18 active Supabase Edge Functions | Authenticated commands, provider integrations, webhook processing and scheduled cleanup |
| LIVE transport | LiveKit | Real-time audio/video, independent publisher tracks, recording/egress integration |
| Payments | PayPal Edge Functions and wallet schema | Hosted checkout, provider verification and server-side wallet credit |
| Hosting | Render website and backend services | Existing web deployment and separately deployed backend service estate |
| CI/CD | GitHub Actions for CI, Android and delivery | Automated validation, build and controlled deployment gates |

### 2.2 Database inventory

The live public schema contains 75 tables. All currently have RLS enabled. The 88 migration records were reconciled against the repair branch migration filenames in the preceding phase. The main existing data domains are:

| Domain | Existing tables / structures |
|---|---|
| Identity and profiles | \`profiles\`, \`account_preferences\`, \`account_lifecycle\`, \`account_legacy_contacts\`, \`verified_creator_accounts\`, \`verification_requests\`, \`badges\`, \`user_badges\` |
| Social graph and safety | \`follows\`, \`blocks\`, \`tikora_user_reports\` |
| Posts and engagement | \`posts\`, \`comments\`, \`comment_likes\`, \`post_likes\`, \`post_reposts\`, \`post_bookmarks\`, \`creator_stories\`, \`story_views\` |
| Direct messaging and calls | \`dm_messages\`, \`tikora_inbox_preferences\`, \`tikora_calls\` |
| Notifications | \`user_notifications\` |
| LIVE and participation | \`live_rooms\`, \`live_participants\`, \`live_invitations\`, \`cohost_preferences\`, \`live_guest_invitations\`, \`live_guest_participants\`, \`live_chat_messages\`, \`live_recordings\`, \`live_assistant_preferences\` |
| LIVE engagement | \`live_battles\`, \`live_battle_participants\`, \`live_goals\`, \`live_goal_viewer_progress\`, \`live_room_viewer_activity\`, \`live_room_viewer_engagement_windows\`, \`live_ranking_preferences\`, \`live_ranking_age_verification\` |
| Gifts and creator earnings | \`gifts\`, \`gift_events\`, \`gift_combo_sessions\`, \`video_gift_events\`, \`creator_gift_earnings\`, \`tikora_gifting_preferences\` |
| Wallet and top-ups | \`wallets\`, \`wallet_transactions\`, \`wallet_topup_orders\`, \`wallet_topup_packages\`, \`wallet_topup_settings\`, \`wallet_sandbox_balances\`, \`wallet_sandbox_transactions\` |
| Gifter progression and rankings | \`gifter_level_catalog\`, \`gifter_progress\`, \`gifter_program_memberships\`, \`user_gifter_level_badges\`, \`gifter_badge_admin_overrides\`, \`league_scores\`, \`tikora_feature_countdowns\` |
| Fan clubs | \`fan_clubs\`, \`fan_club_memberships\`, \`fan_club_perks\`, \`fan_club_posts\`, \`fan_club_messages\`, \`fan_club_private_settings\`, \`fan_club_heart_me\`, \`fan_club_heart_me_votes\` |
| Creator media | \`video_drafts\` plus post/story media paths and Supabase Storage buckets |
| Administration and workforce | \`tikora_admins\`, \`tikora_admin_audit_log\`, \`company_departments\`, \`company_job_titles\`, \`company_employee_assignments\` |
| Support | \`support_requests\` |

**Important:** the table list is an inventory, not a declaration that every table is complete or every client flow is production-ready. Existing table columns, constraints, policies, triggers, RPCs and Storage policies must be checked before implementation work.

### 2.3 Existing Edge Function boundary

The connected project reports 18 active functions:

- LIVE: \`livekit-token\`, \`manage-live-participant\`, \`livekit-admin-control\`, \`livekit-recording\`, \`livekit-recording-webhook\`, \`cleanup-stale-live-rooms\`, \`tikora-provider-health\`.
- Payments: \`paypal-create-order\`, \`paypal-capture-order\`, \`paypal-webhook\`, \`paypal-webhook-sandbox\`, \`paypal-public-config\`, \`paypal-sandbox-wallet\`.
- Platform operations: \`cleanup-expired-stories\`, \`delete-tikora-account\`, \`render-admin-control\`, \`tikora-supabase-control\`, \`provider-diagnostics\`.

Webhook functions intentionally have gateway JWT verification disabled only where the provider calls them directly; handlers must verify the provider signature before accepting an event. Other user commands must authenticate the caller and authorize the requested resource inside the function.

## 3. Target logical architecture

\`\`\`text
React Web Client ───────────────┐
                               ├─ Shared feature modules / typed client SDK
Capacitor Android Client ──────┘              │
                                              ├─ Supabase Auth (identity/session)
                                              ├─ Supabase Data API + RLS (user-scoped reads/writes)
                                              ├─ Supabase Edge Functions (privileged commands)
                                              │       ├─ LiveKit token / participant control
                                              │       ├─ PayPal checkout / capture / webhook
                                              │       ├─ account lifecycle / moderation
                                              │       └─ provider diagnostics / scheduled jobs
                                              ├─ PostgreSQL (canonical records + atomic RPC)
                                              ├─ Supabase Realtime (authorized state/events)
                                              ├─ Supabase Storage (private media + signed access)
                                              ├─ LiveKit (audio/video media plane)
                                              ├─ PayPal (external payment authorization)
                                              └─ Render (web hosting and services; gateway cutover gated)
\`\`\`

### 3.1 Service boundaries

1. **Client presentation:** screens and feature components. No service secrets, payment decisions, role assignment or wallet balance mutation in the browser.
2. **Identity and access:** Supabase Auth authenticates identities. Database-backed role membership and server-side checks authorize elevated operations. User-editable metadata must never grant admin privileges.
3. **Social domain:** profiles, follows, blocks, posts, comments, stories and feed eligibility.
4. **Conversation domain:** direct messages, call signaling, inbox preferences and notifications.
5. **LIVE control plane:** PostgreSQL owns rooms, host/co-host/guest roles, invitations, bans, visibility and state transitions. Edge Functions issue LiveKit tokens only after validating those records.
6. **LIVE media plane:** LiveKit transports independent audio/video tracks. It is not the authority for Tikora account status, billing, moderation or durable room membership.
7. **Commerce and ledger:** PayPal confirms payment; server-side code checks amount/currency/order identity; a single database transaction updates wallet and immutable transaction records.
8. **Creator and community:** Fan Clubs, gifts, badges, gifter progress, creator rankings, verification and creator analytics.
9. **Trust and safety:** block/report/moderation, verification, admin audit, account lifecycle and content access rules.
10. **Operations:** diagnostics, scheduled cleanup, logging, backups, migration release and provider health.

### 3.2 Render service strategy

The Render workspace currently has a website plus separate API/identity/social/live/messaging/media/commerce/notifications/moderation/admin services. The website and backend services have previously been observed on different Git branches. This is a release-integrity risk.

- Keep the current production website + Supabase Edge Function path working until the gateway contract is proven.
- Do not split business logic between duplicate Supabase and Render implementations.
- Assign one canonical owner to each command and data domain.
- Before gateway activation, record each Render service's repository, branch, build command, start command, environment-variable names, health endpoint, dependencies and traffic owner.
- Make gateway routing an explicit release flag. Roll out one domain at a time with a tested rollback to the current Edge Function path.
- Do not auto-route all traffic merely because the gateway responds.

## 4. Feature-to-service and data map

| Platform subsystem | Client surface | Authoritative backend / transport | Existing data foundation | Key dependency / acceptance condition |
|---|---|---|---|---|
| Sign-up, sign-in, sessions, account switch | Auth and account centre | Supabase Auth + account lifecycle functions | \`auth.users\`, \`profiles\`, \`account_preferences\`, \`account_lifecycle\` | Session refresh, account isolation, recovery and ban/deactivation enforcement |
| Profile, bio, avatar, cover, themes | Profile screens | Supabase Data API + Storage | \`profiles\`, \`account_preferences\` | Private object paths, signed URLs, username uniqueness |
| Follow/follower/friend graph | Profile, following/followers | Postgres + Realtime | \`follows\`, \`blocks\` | No self-follow, uniqueness, blocked-pair visibility |
| For You / Following feeds | Home feed | Feed query/RPC or API service | \`posts\`, \`follows\`, \`blocks\`, engagement tables | Ranking policy, pagination, visibility and freshness |
| Posts, photos, short/long video | Create, feed, post detail | Storage + Postgres | \`posts\`, \`video_drafts\`, \`post_likes\`, \`comments\`, \`post_reposts\`, \`post_bookmarks\` | Upload validation, transcode pipeline, moderation, playback variants |
| Stories | Story tray/viewer | Storage + Postgres + scheduled cleanup | \`creator_stories\`, \`story_views\` | 24-hour expiry and audience checks enforced server-side |
| Comments, reactions, sharing | Post detail | Postgres + Realtime | \`comments\`, \`comment_likes\`, \`post_likes\`, \`post_reposts\` | Author identity, rate limits, block checks |
| Direct messages and inbox | Inbox/chat | Postgres + Realtime | \`dm_messages\`, \`tikora_inbox_preferences\` | Participant-only read/write, recipient DM policy, message pagination |
| Voice/video calls | Call centre | LiveKit media + server call signaling | \`tikora_calls\` | Invite lifecycle, missed/ended state, participant authorization |
| Notifications | Activity centre / push | Postgres + Realtime; push provider integration when selected | \`user_notifications\` | Per-user preferences, idempotent fan-out and device tokens |
| LIVE creation and viewer | LIVE studio / viewer | Edge Functions + LiveKit + Postgres | \`live_rooms\`, \`live_participants\` | Room state machine, host ownership, subscribe-only viewers |
| Co-host modes | Co-host stage | LIVE control plane + LiveKit | \`cohost_preferences\`, \`live_invitations\`, \`live_participants\` | Separate host roles; Duo/Trio/Squad/Team 2v2 capacity invariants |
| Multi-Guest | Guest invitations and stage | LIVE control plane + LiveKit | \`live_guest_invitations\`, \`live_guest_participants\` | Distinct guest workflow; do not merge with Co-host semantics |
| LIVE chat, goals, battles | LIVE overlays | Postgres + Realtime | \`live_chat_messages\`, \`live_goals\`, \`live_goal_viewer_progress\`, \`live_battles\`, \`live_battle_participants\` | Room membership, rate limits, anti-spam and authoritative scores |
| LIVE gifts, combo, gift animations | Gift tray and stage | Postgres atomic RPC + Realtime | \`gifts\`, \`gift_events\`, \`gift_combo_sessions\`, \`wallets\`, \`wallet_transactions\` | Atomic debit/credit ledger, replay-safe event IDs |
| Video gifts | Post viewer | Postgres atomic RPC | \`video_gift_events\`, \`wallets\`, \`wallet_transactions\` | Validate post visibility and recipient/sender state |
| Coins, recharge, packages | Wallet/top-up | PayPal Edge Functions + Postgres | \`wallet_topup_orders\`, \`wallet_topup_packages\`, \`wallet_topup_settings\`, wallet ledger | Server-calculated price, provider verification, idempotent credit |
| Creator monetization | Creator Studio / earnings | Postgres ledger and reporting | \`creator_gift_earnings\`, \`gift_events\`, \`video_gift_events\` | Gross gift value is not cash payout; payout rails are not currently established |
| Gifter levels, badges, fan ranking | Profile / LIVE ranking | Postgres functions + scheduled ranking | \`gifter_level_catalog\`, \`gifter_progress\`, \`user_gifter_level_badges\`, \`league_scores\`, \`user_badges\` | Deterministic thresholds, anti-abuse and auditable admin overrides |
| Fan Clubs and perks | Fan Club pages/chat | Postgres + Realtime | \`fan_clubs\`, \`fan_club_memberships\`, \`fan_club_perks\`, \`fan_club_posts\`, \`fan_club_messages\` | Membership-based authorization; paid recurring membership not assumed |
| Verification / Live Pro | Profile / admin | Postgres + admin RPC | \`verification_requests\`, \`verified_creator_accounts\`, \`user_badges\` | User requests cannot self-approve; audit every decision |
| Search / discovery | Search and creator directory | Indexed Postgres initially; dedicated search only if measured need | \`profiles\`, \`posts\`, \`fan_clubs\`, follows and ranking data | Respect private profiles, blocks, bans and audience visibility |
| Recommendations / rankings | For You, Popular LIVE, League | Ranking queries/jobs | \`posts\`, follows, engagement, \`league_scores\`, LIVE activity/ranking tables | Versioned ranking policy, abuse filtering, explainable feature inputs |
| Admin Centre / moderation | Admin screens | Server-validated admin RPC / Edge Functions | \`tikora_admins\`, \`tikora_admin_audit_log\`, reports, verification, lifecycle tables | Role check inside each privileged function; no client-trusted role |
| Support and help | Help centre | Supabase + notification workflow | \`support_requests\` | Private user tickets, staff scope and retention policy |
| Analytics / diagnostics | Creator and admin analytics | Aggregates/jobs + provider logs | Existing engagement, gift, LIVE, audit and support records | Minimize PII; aggregate instead of duplicating event streams prematurely |

## 5. Database engineering policy

### 5.1 Reuse before create

The current 75-table model already covers the major platform domains. Before proposing any new table:

1. Search the full live schema, including non-public schemas, for equivalent records.
2. Inspect all columns, PKs, FKs, unique/check constraints and indexes.
3. Inspect RLS policies, grants, triggers, RPCs, views and Storage policies.
4. Search application code, Edge Functions and migrations for existing reads/writes.
5. Confirm whether the gap is a missing column, relationship, constraint, index, policy, RPC, job or merely UI wiring.
6. Add a table only if a distinct durable entity cannot safely fit an existing normalized model.

### 5.2 Data modelling conventions

- Use UUID primary keys for user-generated entities; reference \`auth.users(id)\` or \`profiles(id)\` consistently according to existing conventions.
- Add explicit foreign keys and deliberate \`ON DELETE\` behavior. Use cascade only for dependent records whose lifecycle truly follows the parent; preserve audit/financial history.
- Add uniqueness constraints for idempotency keys, one membership per user/club, one follow edge per pair, one active participation per room/user/role and provider event IDs where applicable.
- Add CHECK constraints for bounded states, nonnegative balances, positive quantities, currency formats and valid lifecycle transitions.
- Index foreign-key columns and common filter/order paths. Use partial indexes for active/pending records where justified.
- Store timestamps as \`timestamptz\`; store currency as integer minor units or exact numeric with explicit currency code; never use floating point for money.
- Keep wallet and gift transactions append-only. Corrections should be compensating ledger entries, not edits to historical transactions.
- Keep provider payloads minimal, validated and redacted; do not store payment card data or provider secrets.

### 5.3 Candidate gaps to investigate, not create blindly

These are architecture-level concerns requiring code/schema audit before a migration is designed:

- Device push-token registry and notification delivery receipts if push delivery is activated.
- Media asset/transcode job state and rendition metadata if the current media pipeline cannot represent them.
- Search indexing / recommendation impression and feedback events if current analytics cannot support ranking evaluation.
- Creator payout accounts, payout batches, tax/compliance and dispute/refund records only when a compliant payout product is formally scoped.
- Durable moderation case/evidence workflow if the existing reports and admin audit model cannot support it.
- Data retention/consent records where legally required.

Do not create any of these solely because they appear in this list.

## 6. Authentication, authorization and data security

### 6.1 Identity and roles

- Supabase Auth is the identity provider. \`auth.uid()\` is the user identity boundary.
- Ordinary users have no role escalation path. Elevated roles are stored in trusted server-controlled records (existing \`tikora_admins\` and approved role model), not editable \`user_metadata\`.
- Admin and super-admin checks must happen inside every privileged RPC or Edge Function, not just by hiding UI controls.
- Role changes require privileged server operations, reason, actor identity and audit log.
- Service-role credentials are server-only and must never appear in \`VITE_*\`, source maps, browser bundles, mobile assets or committed environment files.

### 6.2 RLS rules

- All exposed-schema tables retain RLS.
- Policies are feature-specific, least-privilege and include row ownership/participant predicates. \`TO authenticated\` alone is not authorization.
- UPDATE policies include both \`USING\` and \`WITH CHECK\`.
- Views must use \`security_invoker = true\` where supported or remain inaccessible to untrusted roles.
- SECURITY DEFINER functions require a documented need, fixed safe \`search_path\`, explicit caller authorization and narrowly granted EXECUTE privileges.
- Never grant anon/authenticated broad execute permissions just to resolve a client error.
- Block, ban, deactivation, private-profile and message-policy rules must be applied consistently across direct queries, RPCs, Edge Functions, realtime channels, search and storage signed URL issuance.
- Storage objects use private buckets by default; access is granted through policy-checked reads or short-lived signed URLs.

### 6.3 Security issues currently observed

The current Supabase advisor reports a high Edge Function error rate on \`cleanup-stale-live-rooms\` (recent sample 71.43% of 7 requests), six anon-callable SECURITY DEFINER functions, 70 authenticated-callable SECURITY DEFINER functions, leaked-password protection disabled, and \`pg_net\` in the public schema. These are review findings, not proof that every function is exploitable. Each function needs an authorization test before grants or execution modes are changed. The LiveKit cleanup error is a provider credential/configuration blocker and belongs in the provider readiness gate.

## 7. API contracts and communication

### 7.1 API contract rules

- JSON over HTTPS; version prefix \`/v1\` for the gateway.
- Bearer Supabase access token for user commands.
- Validate input with strict schemas, reject unknown privileged fields, and derive actor identity from verified JWT—not request body.
- Standard success envelope: \`{ "data": ..., "request_id": "..." }\`.
- Standard error envelope: \`{ "error": { "code": "...", "message": "...", "retryable": false }, "request_id": "..." }\`.
- Cursor pagination for feeds, messages, notifications and directories; never offset-scan unbounded high-volume tables.
- Idempotency key for payments, gifts, wallet mutations and retryable command endpoints.
- Rate-limit auth, messaging, comments, invitations, gifts, reports and search.
- Keep existing Supabase RPC/Edge Function routes working until each gateway replacement has contract tests and a rollback.

### 7.2 Existing API adapter routes

\`src/lib/api.ts\` currently maps these routes to Edge Functions when gateway mode is disabled:

| Client route | Current function |
|---|---|
| \`POST /v1/live/token\` | \`livekit-token\` |
| \`POST /v1/commerce/checkout/orders\` | \`paypal-create-order\` |
| \`POST /v1/commerce/checkout/capture\` | \`paypal-capture-order\` |
| \`POST /v1/commerce/paypal/public-config\` | \`paypal-public-config\` |
| \`POST /v1/commerce/paypal/sandbox-wallet\` | \`paypal-sandbox-wallet\` |
| \`GET /v1/commerce/coin-packages\` | Direct read of active \`wallet_topup_packages\` |

Do not rename or change these contracts without compatibility tests for web and Android clients.

### 7.3 Target domain API surface

This is the target contract catalogue for subsequent implementation; it does not assert that every route exists today.

| Domain | Example commands / queries | Authority |
|---|---|---|
| Identity | \`GET /v1/me\`, \`POST /v1/account/deactivate\`, \`POST /v1/account/delete\` | Auth + lifecycle function |
| Social graph | \`POST /v1/users/{id}/follow\`, \`DELETE /v1/users/{id}/follow\`, \`POST /v1/users/{id}/block\` | RLS/RPC |
| Feed | \`GET /v1/feed?mode=for_you&cursor=...\` | Feed query/service |
| Posts/media | \`POST /v1/posts\`, \`POST /v1/media/uploads\`, \`GET /v1/media/{id}\` | Storage + Postgres |
| Messaging | \`GET /v1/conversations\`, \`POST /v1/messages\`, \`POST /v1/calls\` | Postgres + LiveKit |
| LIVE | \`POST /v1/live/rooms\`, existing token route, \`POST /v1/live/rooms/{id}/end\` | LIVE Edge Functions + Postgres |
| Co-host | \`POST /v1/live/rooms/{id}/cohosts/invitations\` | Existing co-host RPC / function |
| Multi-Guest | \`POST /v1/live/rooms/{id}/guests/invitations\` | Separate guest RPC / function |
| Gifts | \`POST /v1/live/rooms/{id}/gifts\`, \`POST /v1/posts/{id}/gifts\` | Atomic wallet/gift RPC |
| Commerce | Existing checkout routes and PayPal webhooks | PayPal + server verification |
| Notifications | \`GET /v1/notifications\`, \`POST /v1/notifications/{id}/read\` | User-scoped database |
| Admin | \`GET /v1/admin/reports\`, \`POST /v1/admin/accounts/{id}/status\` | Admin RPC / Edge Function |
| Search | \`GET /v1/search?q=...\` | Visibility-aware search |
| Analytics | \`GET /v1/creator/analytics\` | Aggregates / authorized reporting |

## 8. Realtime, messaging and LIVE architecture

### 8.1 Supabase Realtime

Use Realtime for durable state notifications and low-bandwidth collaboration:

- DM inserts and read-state changes for conversation participants only.
- Notification inserts/updates for the owner only.
- LIVE room metadata, participant roster and invitation status for authorized room members.
- Co-host and Multi-Guest roster events on separate logical channels and tables.
- Fan Club messages/posts for current members.
- Wallet/gift summary refreshes from committed database records, not as the ledger itself.

Subscribe only after authorization; unsubscribe on route/account changes. Realtime events are hints to refetch canonical rows. Clients must tolerate duplicate, delayed, missed and out-of-order events.

### 8.2 LiveKit

- Edge Function validates current account status, room state, audience rules, block relationships and requested role.
- Token grants the minimum room and publish/subscribe permissions for a short lifetime.
- Viewer token: subscribe only. Host/co-host/guest token: publish only when the matching database role is active.
- Independent publisher identities/tracks for each host; no guest-seat reinterpretation of Co-host.
- Co-host layout presets: Host A vs Host B; A/B/C; A/B/C/D; and A+B vs C+D. Multi-Guest remains a separate invitation/capacity system.
- On removal, ban, block or room end, server state changes first, then participant removal/token/session revocation is enforced as supported by provider APIs.
- Egress/recording requires provider configuration, explicit creator consent, storage lifecycle and retention controls.
- Android gameplay sharing requires a native MediaProjection-to-LiveKit bridge; browser \`getDisplayMedia\` is not a substitute for native support.

### 8.3 Messaging

- Postgres stores message content, sender, recipient/conversation identity, timestamps and delivery/read state.
- RLS checks both conversation participants and recipient preferences.
- Realtime delivers new messages; clients fetch paginated history from Postgres.
- Attachments are private Storage objects with signed access and upload scanning/validation.
- Call signaling is separate from the media plane; LiveKit transports audio/video only after a server-authorized call state exists.

## 9. Media storage and delivery

- Use private Supabase Storage buckets for original uploads and sensitive assets; public delivery is an explicit product decision.
- Upload through authenticated, size-limited, MIME-validated paths. Use server-generated object paths; never trust client filenames.
- Persist object paths and ownership metadata, not expiring signed URLs, in relational rows.
- Generate thumbnails and playback renditions asynchronously; keep original, preview, thumbnail and streaming rendition lifecycles linked.
- Use resumable/chunked upload for large video where supported; surface upload progress and retry.
- Enforce per-account quotas, moderation state, deletion propagation and retention.
- Add CDN/transcode infrastructure only after current Storage delivery and measured traffic justify it.
- Signed URLs must be issued only after visibility, block, ban, deletion and membership checks.

## 10. Payments, wallet and financial integrity

- PayPal hosted checkout keeps card entry outside Tikora.
- Client submits package ID / requested quantity and idempotency key only; server loads approved price and currency.
- Server creates provider order, stores internal order snapshot, validates return/capture and webhook signatures, and checks amount/currency/provider IDs.
- One Postgres transaction locks the order, records provider capture, appends wallet transaction and updates balance exactly once.
- Wallet balance is a materialized current balance; immutable ledger entries are the financial audit source.
- Never accept a client-supplied coin balance, price, creator earning or admin role.
- Sandbox and live credentials, webhook IDs and API base URLs are isolated.
- Refunds, disputes, payout accounts, tax, cash conversion and creator withdrawals are explicitly outside the currently verified system and require a separate approved financial design before implementation.

## 11. Search, recommendation, ranking and analytics

Start with Postgres indexes and existing ranking tables/functions. Avoid introducing a separate search cluster until query latency, relevance or scale requires it.

- Search must enforce private profiles, blocks, bans, account status and content visibility before returning results.
- Feed ranking should be a versioned, server-owned policy using eligible content, freshness, followed relationships, meaningful engagement and negative feedback.
- Exclude spam, artificial engagement, hidden/removed content and ineligible accounts.
- Use separate scoring pipelines for For You, Following, Popular LIVE, daily creator rankings, weekly League and gifter rankings; do not conflate their units or eligibility.
- Persist ranking snapshots only where reproducibility/history is required. Use existing \`league_scores\` and LIVE ranking tables where their semantics match.
- Track impressions, watch duration, completion, skips, follows, reports and hides only with a defined privacy/retention policy. Do not add analytics tables until existing event/logging options are assessed.
- Monitor p50/p95 query latency, feed freshness, realtime lag, recommendation coverage and abuse rates.

## 12. Notifications, jobs, logging and monitoring

- Database triggers/RPCs create durable notification records; external push delivery is an asynchronous side effect.
- Use a transactional outbox pattern if push/provider delivery must be retried reliably. First inspect whether existing notification triggers and jobs already provide this.
- Jobs must be idempotent, bounded, observable and safe to retry: story expiry, stale LIVE room cleanup, ranking snapshots, notification delivery, media processing and retention.
- Every request has a correlation/request ID. Logs redact JWTs, API keys, webhook secrets, payment details and private message bodies.
- Monitor client errors, Edge Function 4xx/5xx, Postgres saturation/slow queries, RLS denials, Realtime disconnects, LiveKit room/token failures, PayPal webhook verification and Render health.
- Alert on elevated failure rate and repeated cleanup failures; do not suppress a provider error by marking the room closed without reconciling provider state.
- Provider diagnostics must report presence/health without returning secret values.

## 13. Backup, recovery and availability

- Confirm Supabase project plan retention, PITR availability, backup schedule and restore procedure; do not assume a backup exists merely because the database is hosted.
- Establish a documented RPO/RTO with the project owner before promising recovery targets.
- Back up database and Storage object metadata/content according to retention and compliance needs.
- Test restore into an isolated project on a schedule; validate schema, row counts, object availability, auth configuration and critical user flows.
- Keep migrations in Git and use forward-fix migrations. Never use production reset or destructive schema rewrite to resolve drift.
- Keep Render service configuration and release identifiers documented; retain the last known-good deployment and rollback steps.
- Document incident response for credential rotation, provider outage, compromised account, payment mismatch and accidental content deletion.

## 14. Environment and deployment requirements

| Setting group | Web / Android client | Server-only secret/config |
|---|---|---|
| Supabase | Project URL + publishable key (legacy anon only for compatibility) | Service role / secret key only in trusted runtime |
| API gateway | Optional API base URL + explicit enable flag | Gateway service credentials / internal auth |
| LiveKit | No API secret; only URL/token returned for session | LiveKit URL, API key, API secret |
| PayPal | Public client/config only where needed | Environment-specific client ID/secret, webhook ID, allow-listed API base |
| Storage/media | Public bucket identifiers only if truly public | Signed URL / service access stays server-side |
| Render | Public site/API URL only | Per-service environment variables; no secret duplication |
| Observability | Public error reporting DSN only if configured | Provider log credentials and private telemetry keys |

Required environments: local development, isolated CI/test, staging, production. Each needs distinct Supabase project/provider credentials, PayPal sandbox/live separation, LiveKit project/keys and Render service configuration. Never copy production secrets into CI logs or local example files. Validate required variable names and safe placeholders in CI; inject real values from secret managers at deploy time.

## 15. Safe migration and backward-compatibility process

1. Inspect live schema and migration history; compare with repository before generating SQL.
2. Build schema changes additively: nullable column/table/index first; dual-read/write only when needed.
3. Backfill in bounded batches with checkpoints and row-count validation.
4. Deploy server code that understands old and new forms.
5. Add constraints after data validation; add indexes concurrently where supported and operationally safe.
6. Switch reads/writes behind a feature flag; monitor errors and latency.
7. Remove obsolete fields/routes only in a later release after all clients are upgraded.
8. Use compensating/forward migrations for rollback; do not assume a destructive down migration can restore user data.
9. Run local disposable database reset/migration tests, staging smoke tests and advisor checks before production.
10. Apply production migrations only after reviewed PR, approved maintenance window if needed, backup/restore readiness and explicit deployment authorization.

Migration naming/versioning must follow the repository's existing CLI-generated conventions. Never invent version timestamps or rename already-applied live migration history casually.

## 16. Implementation dependencies and phase sequencing

| Dependency order | Workstream | Prerequisite / exit gate |
|---:|---|---|
| 1 | Stabilize credentials, CI and migration baseline | Provider secrets rotated; clean CI; 88 migration history parity; no secret in current tracked files |
| 2 | Auth and authorization hardening | Role model documented; RLS/function grants reviewed; ban/block/private rules tested |
| 3 | API contract and service ownership | Render branch/owner map; gateway compatibility tests; rollback proven |
| 4 | Media pipeline | Bucket/policy inventory; upload validation; processing and deletion lifecycle |
| 5 | Core social graph and content | Auth + RLS stable; post/feed/story end-to-end tests |
| 6 | Messaging and notifications | Conversation authorization; recipient preferences; durable notification workflow |
| 7 | LIVE control plane | Room state machine, token authorization, co-host vs Multi-Guest separation |
| 8 | LIVE media, recording and Android capture | Valid LiveKit credentials; device tests; Egress and storage lifecycle |
| 9 | Gifts, wallet and payments | PayPal sandbox verification; idempotent ledger tests; live activation approval |
| 10 | Fan Clubs, badges and creator programs | Membership authorization, progression rules and audited admin controls |
| 11 | Search, recommendations and rankings | Visibility filters, event quality and measurable ranking acceptance criteria |
| 12 | Admin, moderation and support | Privileged RPC audit, audit logging, case workflows and operator permissions |
| 13 | Analytics and monetization reporting | Defined metrics, privacy/retention, accounting reconciliation |
| 14 | Reliability and release operations | Restore drill, observability, load tests, rollback and release gates |
| 15 | Full end-to-end acceptance | Web + Android + realtime + provider + security regression matrix |
| 16 | Production rollout | Explicit sign-off, staged rollout, monitoring and rollback owner |

## 17. Completion gate

Phase 2 architecture is considered documented when:

- [x] Existing React/TypeScript/Vite, Capacitor, Supabase, LiveKit, PayPal and Render components are inventoried.
- [x] Live database table inventory and existing data domains are mapped.
- [x] Feature-to-service/data map covers social, content, LIVE, Co-host, separate Multi-Guest, messaging, gifts, wallet, fan clubs, creator programs, moderation, admin, search, ranking and analytics.
- [x] API adapter routes already present in the repository are recorded separately from proposed target contracts.
- [x] Auth, RLS, privileged functions, storage and provider boundaries are defined.
- [x] Realtime, media, payments, jobs, backup, logging, environments and migration process are specified.
- [x] Implementation dependencies and acceptance gates are sequenced.
- [x] No duplicate table/service or production schema change was introduced by this architecture phase.

**Not yet certified:** feature completeness, production capacity, every SECURITY DEFINER function's authorization, LiveKit credential health, PayPal live checkout, native Android gameplay capture, push delivery, creator payouts, full search/recommendation telemetry and disaster-recovery restore. These require implementation and verification in later phases.

**Phase 2 decision:** retain the existing 75-table database and current Supabase-first execution path. Do not create another schema, microservice, wallet, messaging system, LIVE room system or identity store. Build only evidence-backed gaps, one reversible change at a time.
