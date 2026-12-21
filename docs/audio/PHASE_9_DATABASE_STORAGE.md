# TIKORA Phase 9 — Audio database and secure storage

## Dependency and rollout order
This additive migration depends on PR #303's `20261221130000_unified_real_audio_library.sql`. It is stacked on that branch. Merge PR #303 first, then rebase/merge Phase 9. PR #308 (Phase 8 directory contract) is a separate open PR and should be merged before production ingestion.

Do not apply this migration to production before PR #303 is merged. The live database currently has no `audio_assets` or `audio_asset_preferences` tables. Existing `licensed_music_usage_jobs`, creator media, and soundtrack paths are preserved.

## Added schema
- Canonical 17-row `audio_asset_categories` and normalized `audio_asset_category_links`.
- Append-only `audio_asset_versions` with immutable paths, version numbers, source filename, technical metadata and unique SHA-256.
- `audio_asset_checksums`, version-specific `audio_asset_licences` and `audio_asset_attributions`.
- Backend-written `audio_asset_download_events` and `audio_asset_installations`.
- `audio_assets.availability_status` and `current_version_id`; UUIDv4 text IDs preserve the existing frontend string-ID contract and align with Phase 8.
- Service-role-only `set_current_audio_asset_version`, which atomically switches an asset only when both the version and its commercial redistribution licence are verified.
- RLS on all new public tables. Client writes are revoked; authenticated users can read only active/verified catalogue metadata and their own download events.

## Storage security
The dedicated `tikora-audio` bucket stays private. The existing `tikora-media` bucket is not modified because it stores creator posts, drafts, messages, profiles and soundtracks under separate established policies. No authenticated INSERT, UPDATE or DELETE policy is created for `tikora-audio`; trusted ingestion uses the service-role key server-side only. Uploads must use `upsert: false` and immutable object paths. Replacement creates a new version and object; it never overwrites the previous object.

The signed-read policy checks the asset's current version, object path, SHA-256, verification status, availability and version-specific licence. Do not persist signed URLs.

## Compatibility
The Phase 3 catalogue's text ID is retained for existing client code but new IDs are generated as UUIDv4 text. Existing flat category/licence columns remain for the Phase 3 UI; normalized relationship tables are added alongside them. Existing catalogue rows, if any, are backfilled into version, checksum, licence and category records without activating them.

## Verification plan after prerequisite migrations
1. Verify 17 categories, RLS and private bucket.
2. In a disposable project, create a pending asset/version and upload a non-production WAV with create-only semantics.
3. Confirm duplicate path uploads fail; duplicate SHA-256 and duplicate asset/version rows fail.
4. Confirm anon/authenticated clients cannot upload, update, delete or retrieve pending assets.
5. Add a verified QC record and commercial redistribution licence; call `set_current_audio_asset_version`.
6. Confirm authenticated signed preview works only for the active verified asset; confirm download-event rows are owner-scoped.
7. Confirm version rows cannot be updated/deleted and replacement creates a new version/path while preserving the old bytes.
8. Compare stored object bytes to the database SHA-256, then remove test fixture data from the disposable project.

## Current production status
This PR does not apply migrations, create a production bucket, upload files, deploy the Edge Function, or issue production signed URLs. Production currently has only private `tikora-media` and `tikora-replays` buckets; `tikora-audio` is created by prerequisite PR #303. No audio recording has passed Phase 7, so actual upload/retrieval and checksum consistency tests remain pending schema deployment and a test fixture or approved asset.
