# TIKORA — Facebook-Inspired Product Parity Master Blueprint

Status: implementation blueprint and acceptance register. A listed capability is NOT complete until its UI, API, persistence, authorization, validation, accessibility, responsive behavior, tests, and production deployment are verified.

## Product direction and boundaries
Build an original TIKORA social network informed by the breadth and interaction patterns of Facebook. Do not copy Meta/Facebook logos, proprietary artwork, source code, or claim affiliation. Use TIKORA branding and original UI assets. Scope is TIKORA only. Preserve the existing GitHub repository, existing Supabase project, and existing Render service. Do not create duplicate projects, databases, or repositories. Do not fabricate users, posts, listings, messages, metrics, or completed states.

## Navigation hierarchy
### Global shell
- Home; Friends; Video/Reels; Marketplace; Groups; Pages; Events; Gaming; Notifications; Messenger; Profile; Menu.
- Search entry, create menu, account switch/profile entry, notification badges, responsive mobile navigation, desktop sidebars, keyboard navigation, deep links, browser history, loading/empty/error states.
- Menu search, pinned/favourites shortcuts, See more/less, recently used, role-aware navigation, notification counts, accessible labels and focus states.
### Home and feeds
- Main ranked feed and chronological feed; Friends-only feed; Following; Favorites; Groups feed; Pages feed; media/video feed.
- Stories tray; composer; posts; photo grids; videos; link previews; shared posts; suggested content; sponsored content only when an actual ad system exists.
- Feed controls: favorites, snooze, unfollow, reconnect, hide, see less/more, report, why am I seeing this, content preferences, refresh and pagination.
- Composer: text, photo, multi-photo, video, album, feeling/activity, check-in, life event, background, tagging, audience selector, comments controls, scheduling, drafts, alt text, accessibility, content warnings, edit/delete.
- Post lifecycle: publish, edit, delete, archive, pin, feature, save, share, copy link, embed where permitted, reactions, threaded comments/replies, mentions, hashtags, polls, attachment handling, moderation and reporting.
### Stories
- Create photo/video/text stories; camera/gallery selection; crop/rotate; text, stickers, mentions, music where licensed, privacy/audience; drafts; publish; 24-hour expiry; archive/highlights; viewers and reactions; replies; mute/hide/report; story privacy.
### Video and Reels
- Reels/video discovery feed; upload; trim; cover; captions/subtitles; audio rights and licensed audio integration; effects where supported; drafts; schedule; audience; remix/duet only with consent and permissions; comments, reactions, shares, saves, playlists, creator profile, watch history, not-interested controls, reporting, moderation, processing/transcoding, adaptive playback and accessibility.
### Friends and relationships
- Friend requests received/sent; confirm/decline/cancel; people suggestions; mutual friends; birthdays; contacts import only with explicit consent; friends lists/custom lists; close friends; favorites; following/followers; unfollow; remove friend; block/restrict; profile visibility; relationship history and connection notifications.
### Profiles and identity
- Profile timeline; profile/cover photos with crop and audience; intro; About; work; education; places lived; hometown; contact; family/relationships; interests, hobbies, music, books, films, games, travel, links; life events; featured content; photos/videos/albums; friends/followers; posts and tagged posts.
- Profile tabs: Posts, About, Friends, Photos, Videos/Reels, Check-ins, More; View As; profile status; highlights; archive; activity log; profile/tagging review; lock profile where policy permits; verification status; privacy per field; profile search and common interests.
### Groups and communities
- Discover/search; public/private/hidden visibility; join/request/invite; member roles; admins/moderators; rules; questions; pending posts; announcements; featured posts; topics/guides; scheduled posts; events; files/media; group chat/community chat; polls; member management; mute/leave/report; moderation queue; member appeals; insights; ownership transfer and deletion.
### Pages and professional presence
- Create Page; identity/category/details; profile and cover; username; action buttons; Page roles/access; follow/like; feed and Stories; photos/videos; Page inbox; comments/replies; moderation; scheduled posts; events; recommendations/reviews; insights; notifications; linked business tools; Page transparency and verification review.
### Marketplace
- Browse/search/categories/location filters; listing details; seller profiles; create/edit/pause/renew/delete listing; photos; condition/price/location; availability; saved listings; buyer/seller messaging; offers; order and checkout integration; shipping/pickup; payment provider integration; refunds/disputes; ratings/reviews; seller tools; prohibited items enforcement; fraud reporting; buyer/seller safety. Never represent a listing or payment as real until persisted and confirmed by provider.
### Events
- Discover/search; create public/private events; host/co-host; cover/details/location/time/timezone; invite friends/groups; RSVP going/interested/decline; guest list privacy; discussion; reminders; calendar export; recurring events; ticket-provider integration; event updates; cancellations; moderation and reporting.
### Messenger
- One-to-one and group conversations; inbox/message requests/spam; send/receive/edit/delete/unsend; reactions/replies/forward; photos/videos/files/voice notes; stickers/GIF/emoji; audio/video calls; group calls; read/delivery/presence controls; typing; search; pinned messages; mute/archive; block/report; attachment limits; notification preferences; privacy and end-to-end encryption only when correctly designed, implemented and independently reviewed.
### Notifications
- Reactions, comments, mentions, tags, friend requests, group/Page activity, event invites/reminders, Marketplace, messages, security and system alerts; grouping, read/unread, mark all read, preferences, delivery channels, quiet hours, deep links and anti-spam controls.
### Search and discovery
- Unified search across people, posts, photos, videos, Reels, groups, Pages, events, Marketplace and public content; filters, recent searches, suggestions, safe search, relevance and privacy enforcement; no leaking private content through search.
### Saved, memories and activity
- Save/unsave and collections; memories/on-this-day controls; archive/trash/restore/permanent delete with retention policy; activity log filters; search history; link history; download/export data; account deactivation/deletion; content ownership and deletion propagation.
### Gaming and live experiences
- Game discovery and supported game integrations; achievements/leaderboards only with verified events; live broadcasts, chat, moderation, creator tools, replay and reporting only after streaming infrastructure and safety controls are operational.
### Settings and privacy — every submenu
- Accounts/profile; personal details; username/contact; password/security; active sessions/devices; login alerts; MFA; recovery; connected apps; privacy checkup; audience/default sharing; who can find/contact/friend/follow; profile and tagging; blocking/restrictions; story/Reels controls; messaging delivery; public content; search visibility; location permissions; notifications; feed preferences; media/autoplay/data saver; accessibility; language/region/timezone; theme; payments/orders; subscriptions only if offered; ads preferences only if ads exist; support/help; legal/terms; data access/download; deactivation/deletion.
### Help, safety and integrity
- Help center; report a problem; report content/account; appeals; safety center; community standards; spam/fraud/impersonation protections; rate limits; moderation queues; audit trails; age-appropriate defaults; privacy and security education; crisis escalation workflows where legally required.
## Children, teens and parental supervision
- Age-aware onboarding and date-of-birth validation; minimum-age policy and jurisdiction-aware rules; teen-by-default privacy and contact limits; age-appropriate content recommendations; restricted discovery and adult contact protections; reporting/blocking tools; screen-time reminders and quiet hours.
- Parent/guardian supervision is an opt-in, transparent relationship with verified authority and age-appropriate consent. Provide setup/invitation, clear status, revocation, guardian controls, teen-visible notices, reviewable safety settings, escalation/reporting, and audit history.
- Parents may manage defined safety settings and receive appropriate safety alerts, but must not receive covert access to passwords, private message contents, or unrestricted private activity. Do not build secret surveillance. Respect applicable child privacy, consent, data minimization, retention, and regional legal requirements.
- Separate child/teen experience from adult experience with explicit policy enforcement, not merely hidden UI. Prevent age bypass; provide guardian-assisted recovery and safe account deletion.
## Cross-cutting engineering requirements
- Supabase Postgres is the source of truth for production social data. Supabase Auth remains the identity provider. Use migrations, foreign keys, indexes, row-level security, least privilege, server-side authorization, auditability and rollback plans.
- Supabase Storage for uploads with signed URLs, MIME/size validation, scanning/moderation pipeline, ownership checks, transformations and lifecycle cleanup.
- Realtime for supported live updates; durable queues/jobs for notifications, media processing and scheduled work; idempotency and retry policies.
- Search indexes and feed ranking must enforce the same visibility rules as direct reads. Cache invalidation and pagination must be correct.
- Integrate only existing approved providers/configuration. Never rotate production secrets or overwrite environment values as a shortcut.
- Responsive desktop/tablet/mobile/foldable layouts; semantic HTML; keyboard support; screen-reader labels; contrast; reduced motion; localization and timezone correctness.
- Security: CSRF protections where cookie-authenticated mutations require them, origin checks, rate limits, abuse controls, input validation, output escaping, secure cookies, session revocation, dependency scanning, backups and restore drills.
- Observability: structured redacted logs, error monitoring, health/readiness checks, metrics, traces, alerting and admin audit logs. Never log tokens, passwords, private messages or secrets.
## Required delivery process and definition of done
1. Inventory all current routes, screens, API handlers, schema, migrations, storage buckets, environment variables, tests and deployed behavior.
2. Produce a feature-to-code traceability matrix. Each leaf item maps to UI route/component, API, database tables/policies, provider dependency, tests and status.
3. Migrate production social data off local JSON to the existing Supabase Postgres project before enabling production social workflows. Preserve user accounts and existing data; create backups and reversible migrations.
4. Implement vertical slices in dependency order: identity/profile/privacy; feed/posts/media; connections; groups/Pages; messaging/notifications; discovery/Marketplace/Events; video/live; settings/safety/parental supervision.
5. Add automated unit, integration, RLS/security, accessibility, responsive and browser end-to-end tests. Test real user roles and parent/teen boundaries using controlled test accounts.
6. Deploy incrementally to the existing Render service. Check build, runtime logs, health endpoint, migrations and critical flows after every release.
7. Mark each leaf as NOT STARTED, IN PROGRESS, BLOCKED, VERIFIED or LIVE. VERIFIED requires reproducible test evidence; LIVE requires production confirmation. No placeholder page may be labelled implemented.
8. Final acceptance: every approved leaf has a working end-to-end path, persisted data, correct authorization, mobile/desktop behavior, empty/error/loading states, tests, and production verification. Maintain a visible register of remaining blockers; never claim all features complete while any required leaf remains unverified.
