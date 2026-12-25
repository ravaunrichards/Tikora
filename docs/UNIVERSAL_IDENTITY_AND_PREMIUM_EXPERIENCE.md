# TIKORA Universal Identity, Premium Experience and Media Library

**Status:** Architecture baseline and implementation acceptance criteria. This document does not claim that the features below are already implemented or production-verified.

## Non-negotiable product rules

1. Preserve every permanent TIKORA reference repository, original source path, manifest record, asset, brand decision and existing feature contract. References are read-only inputs. Never overwrite, rename, delete, or replace source references as part of product implementation.
2. TIKORA Auth is the only account identity provider for embedded and standalone first-party features. Do not create separate MeetWave, GameWave, Academy, 3D Labs or LiveRoom credentials.
3. The Supabase `profiles.id` row is the canonical profile record, keyed to `auth.users.id`. Feature-specific data (course progress, game stats, meeting preferences, creator settings) may remain feature-specific, but identity fields must not be duplicated as independent sources of truth.
4. Keep private credentials and service-role keys server-side. Embedded apps receive short-lived, scoped, user-authorized sessions or tokens; never place privileged credentials in URLs, local storage, iframe messages or browser bundles.
5. Do not claim a feature is complete until tests pass against the current branch and the relevant production integration has been verified.

## 1. Canonical profile contract

The canonical profile contract is sourced from the signed-in user's `profiles` row. Identity fields include `id`, `username`, `display_name`, `bio`, `avatar_url`, `avatar_path`, `cover_url`, `cover_path`, `profile_theme` and `profile_wallpaper`, plus the approved public contact and verification fields already present in the schema.

- Resolve all avatars by stable `userId`, using the shared canonical avatar resolver and private `tikora-media` signed URLs.
- Resolve display name, username, biography and cover art from the same profile query/cache, not from user-editable Auth metadata.
- Keep Auth metadata only for sign-up/profile bootstrap compatibility; never let it override an existing canonical profile.
- Centralize profile loading, update persistence, cache invalidation, realtime refresh and optimistic rollback in one shared profile provider/hook.
- On profile update, persist once to `profiles`, invalidate canonical caches, broadcast a versioned same-origin/cross-origin profile-change event, and refresh all mounted surfaces.
- Feature apps acknowledge the profile revision/user ID they applied. Reject messages from unexpected origins or iframe windows and ignore stale revisions.
- Signed-out state clears feature identity. Account switching must not leak the prior account's cached profile or media URLs.
- Preserve feature-specific privacy rules: public profile fields only in public previews; private contact, email, security and account data never broadcast to feature iframes.

## 2. Embedded and standalone feature protocol

Use a documented, versioned TIKORA identity bridge for GameWave, Academy, MeetWave, 3D Labs and future first-party modules.

Minimum profile payload: `userId`, `profileRevision`, `displayName`, `username`, `avatarUrl`, `coverUrl`, `bio` (only when the feature requires it), `membershipEntitlements` (server-authorized and minimal), and `issuedAt`.

The bridge must:
- Validate exact origin, `event.source`, protocol version, schema, payload size and authenticated user ID.
- Use canonical profile data supplied by the TIKORA host; never derive the name/photo from local demo fixtures or stale Auth metadata.
- Require an explicit ACK for the same user ID and profile revision.
- Support profile-changed, session-refresh, logout and feature-ready messages.
- Avoid long-lived bearer tokens in iframe messages. Prefer a backend exchange for a short-lived, audience-scoped feature session. If an existing session bridge is retained temporarily, document its threat model and migration path.
- Use the same TIKORA Supabase project and LiveKit project where the feature is integrated. Standalone mode must authenticate through TIKORA and must not create a parallel user directory.

## 3. Premium visual system and media quality

Create shared design tokens and components for typography, spacing, surfaces, borders, depth, motion, controls, empty states, loading states, dialogs, cards and responsive breakpoints. TIKORA remains the original brand; references inform interaction quality and usability, not copied branding.

- Use high-quality, correctly licensed real imagery for game/course/feature thumbnails and artwork. Never label generated, blank or generic placeholders as real assets.
- Store media metadata (owner, source, licence, alt text, dimensions, crop/focal point, responsive variants, checksum and moderation state).
- Generate responsive thumbnail variants and modern formats where supported; lazy-load below-the-fold media, reserve aspect-ratio space, and provide accessible alt text/fallbacks.
- Provide reduced-motion support, keyboard/touch accessibility, contrast checks, loading/error states and mobile-first layouts.
- 3D effects must be progressive enhancements, GPU-conscious and disabled/reduced when device capability or user preference requires it.
- Every GameWave game card must use artwork that actually matches the named game and must preserve game-specific gameplay controls and state.

## 4. LiveRoom outside-room preview

Provide a discovery/preview state that does not join the room:
- Only public or otherwise authorized preview streams may be shown.
- Display creator canonical avatar/name, room title/category, live status and permitted viewer/engagement metrics.
- Do not publish microphone/camera, create a participant identity, consume a guest seat or issue a publisher token merely to render a preview.
- Entering a room is a separate explicit action that runs normal authentication, audience/privacy, capacity and moderation checks.
- Respect host preview settings, blocked users, age restrictions and room visibility.
- Preview transport must be independently rate-limited and cleaned up when the card leaves view.

## 5. Academy and 3D Labs navigation

Academy navigation must include **Life & Tools** alongside its existing learning, courses, classroom, resources and community surfaces. 3D Labs must include **Life & Tools** alongside its existing 3D studio, design tools, assets, templates and projects. Preserve current route contracts and feature permissions. Both features must render as normal full-page TIKORA destinations with complete viewport visibility, responsive navigation and correct browser history—not clipped/embedded mini-panels.

## 6. Universal file library

The product-facing library is backed by private Supabase Storage and authenticated metadata, not by committing user uploads to Git. Recommended top-level libraries:

- Documents
- Downloads
- Music
- Pictures
- Videos
- Archives
- Other Files

Each library supports file-type subfolders, tags, search, sorting, filters, previews where safe, upload/download, rename, move, duplicate detection, trash/restore, retention controls and per-file access permissions.

Supported extension families must be allowlisted and validated by content/MIME inspection, not extension alone:
- Documents: PDF, DOC, DOCX, ODT, RTF, TXT, MD, CSV, XLS, XLSX, PPT, PPTX.
- Downloads: installer/package/archive types only when safe and explicitly allowed; quarantine unknown executables.
- Music: MP3, WAV, OGG, FLAC, M4A, AAC.
- Pictures: JPG, JPEG, PNG, WEBP, GIF, HEIC where supported, SVG only after sanitization.
- Videos: MP4, MOV, WEBM, MKV where supported.
- Archives: ZIP, 7Z, TAR, GZ.
- Other Files: a restricted quarantine for unknown or unsupported types; never execute uploaded content.

Suggested logical object layout (not a promise of physical directory semantics):
`{user_id}/{library}/{year}/{month}/{file_id}/{safe_filename}`

Store metadata in a dedicated table with owner ID, storage bucket/path, original and normalized filename, detected MIME, extension, size, checksum, created/updated timestamps, folder, tags, visibility, scan state, thumbnail/preview path and deletion state. Use private buckets, signed URLs, per-user RLS, quotas, upload size limits, malware scanning/quarantine, audit logs and lifecycle policies. Never expose service-role credentials.

Repository documentation and non-user-owned product assets may use the `storage-library/` taxonomy. User documents and personal media must remain in authenticated Storage, not Git history.

## 7. LiveRoom and media thumbnails

Create one reusable thumbnail pipeline for creator profiles, posts, Stories, LiveRoom previews, games, Academy courses, 3D Labs projects, audio, documents and videos. Preserve source asset provenance and use the canonical avatar resolver for profile photos. Thumbnails must never substitute an unrelated person's photo or a mismatched game/course image.

## 8. Verification and release gates

Required automated checks:
- One account/profile contract test across every embedded feature.
- Profile update propagation tests for name, username, avatar and cover, including cache invalidation, realtime update and account switching.
- Origin/source/version/schema validation and negative tests for forged iframe messages.
- Standalone TIKORA SSO tests with logout and session expiry.
- Privacy tests proving private profile fields are not sent to feature apps or public previews.
- LiveRoom preview tests proving no participant, publisher token, seat or device permission is created until explicit entry.
- Storage RLS tests for cross-user read/write denial, upload MIME spoofing, quota, path traversal, signed URL expiry, quarantine and restore.
- Thumbnail tests for matching asset identity, responsive sizes, fallback, alt text and lazy loading.
- Academy/3D Labs full-page navigation, history, mobile viewport and Life & Tools route tests.
- Build, typecheck, lint, unit, integration, browser, accessibility, performance and security scans.

Release classification must use PASS / FAIL / PARTIAL / NOT TESTED / NOT APPLICABLE. Do not merge or deploy while a critical security, identity, data migration, privacy or integration gate is failing. Reconcile the currently documented Supabase migration-history drift before creating or applying hosted migrations.

## 9. Reference preservation and external inspiration

The permanent reference repositories remain read-only and are linked by the existing manifest. Keep original repository/path attribution, source pins, hashes and all existing assets. Use TikTok primarily as an interaction/discovery reference; use other well-known products as secondary references for their specialist strengths. Do not copy proprietary branding, assets, source code or distinctive trade dress. Keep TIKORA's own product identity and feature names.
