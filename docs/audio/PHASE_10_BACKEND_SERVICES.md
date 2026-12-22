# TIKORA Phase 10 — Backend Audio Services

## Status and dependency

This function is additive and depends on the Phase 3 unified audio library migration (PR #303) and Phase 9 integrity migration (PR #309). It must not be deployed before those migrations and the private `tikora-audio` bucket exist. The production project inspected for this phase did not yet contain the audio tables or migrations.

Deploy `audio-catalog-api` with gateway JWT verification enabled. The handler also calls `auth.getUser()` for a verified user identity. Administrative operations call the existing `public.is_tikora_admin()` authorization function using the caller's JWT; never infer admin status from user-editable metadata.

Required Edge Function secrets:
- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` (server-side only; never expose to clients)

## Endpoint

All operations use POST JSON to `/functions/v1/audio-catalog-api`. The request must include `Authorization: Bearer <Supabase access token>` and `Content-Type: application/json`. Responses are JSON and `Cache-Control: no-store`.

### Authenticated user actions

| action | Required fields | Result |
|---|---|---|
| `categories` | — | Enabled category registry, ordered by display order |
| `search` | optional `query`, `category`, `limit`, `offset` | Active, available, verified assets only; limit capped at 50 |
| `metadata` | `assetId` | Safe metadata, current version integrity fields and verified commercial licence |
| `availability` | `assetId` | Same verified availability gate as metadata |
| `preferences_get` | — | Current caller's sound preferences only |
| `preferences_set` | `category`, optional `assetId`, optional `enabled` | Upserts caller's own category preference; DB trigger checks selected asset |

Use categories `ringtones`, `video_call_ringtones`, `notifications`, and `messages` for phone, video-call, notification and messaging sound selections. Existing preferences remain keyed by user and category.

### Administrator-only actions

| action | Required fields | Result |
|---|---|---|
| `upload_init` | `mimeType`; optional existing `assetId` | Creates a two-hour signed upload session and a unique, non-overwriting object path |
| `upload_complete` | `assetId`, `uploadId`, `versionNumber`, `mimeType`, `title`, `originalFilename`, `sourceName`, `sourcePageUrl`, `downloadPageUrl`, `licenceName`, `licenceUrl`, `durationMs`, `sampleRateHz`, `channels`, `categories` | Downloads stored object server-side, enforces 25 MiB limit, computes SHA-256, rejects duplicate bytes, and stores pending asset/version/licence/category/attribution records |
| `admin_review_licence` | `versionId`, `licenceId`, `decision` (`verified` or `rejected`), optional `reviewNote` | Reviews licence evidence; commercial use and redistribution must both be allowed for approval |
| `admin_version_history` | `assetId` | Version history without storage object paths |
| `admin_duplicate_check` | `sha256` | Checks the checksum registry |
| `admin_storage_report` | — | Catalogue byte totals, active/pending counts and recent access events |

### Secure upload sequence

1. Admin calls `upload_init` and receives `assetId`, `uploadId`, object `path`, signed upload `token` and `signedUrl`. A server-side, two-hour, single-use upload session binds the asset, version, MIME type, object path and administrator identity.
2. Admin client uploads bytes to the private bucket using `supabase.storage.from('tikora-audio').uploadToSignedUrl(path, token, file, { contentType: mimeType })`.
3. Admin calls `upload_complete` with the session identifiers and provenance/licence/technical metadata.
4. The function reads the stored object with server credentials, validates the audio file signature, calculates SHA-256 from the actual bytes, checks duplicates, and calls a service-role-only SQL function that atomically registers pending asset/version/licence/category/attribution records and consumes the upload session. If registration fails, the object is removed; cleanup failures are surfaced for operator attention.
5. Assets remain unavailable. Licence review alone does not mark the recording technically verified or activate it. A trusted FFmpeg/FFprobe validation workflow must verify duration, sample rate, channels, codec and file integrity before the Phase 9 service-role activation procedure can be used.

Upload paths are unique per version and are never overwritten. The signed upload token is a temporary bearer capability; treat it as a secret and do not log or share it.

## Security and compatibility

- No public bucket or public object URL is created.
- Service-role credentials are used only inside the Edge Function.
- User preference reads/writes use the caller's JWT and existing RLS.
- Administrative writes require the existing database-backed admin check.
- Search and metadata responses omit internal object paths.
- The existing `audio-asset-access` endpoint remains the only preview/download URL issuance path.
- Existing creator media, post soundtrack paths, and `tikora-media` / `tikora-replays` buckets are not modified.
- Invalid input returns 400; missing authentication 401; admin denial 403; unavailable asset/object 404; duplicate bytes 409; oversized upload 413; licence policy failure 422; missing service configuration 503.

## Important verification limits

The upload function hashes the bytes actually stored, but it does not run FFmpeg/FFprobe. Duration, sample rate and channel values supplied at upload are untrusted pending metadata until the separate technical verification worker inspects the file. The storage report is catalogue-derived, not a complete bucket usage or egress metric. URL issuance events are not proof that a client completed a download or playback.

## Verification checklist after prerequisite migrations

- Confirm authenticated user can list categories/search and cannot see pending/unavailable assets.
- Confirm preferences can only be read/written by their owner and invalid category/asset selections fail.
- Confirm non-admin upload/review/report requests return 403.
- Upload a synthetic audio fixture into a disposable test bucket/project; complete metadata registration; compare stored SHA-256 against an independently computed digest.
- Upload identical bytes under a new upload session; expect 409 and cleanup of the duplicate object.
- Confirm a missing upload returns 404 and an oversized upload is removed and returns 413.
- Confirm version history contains no storage paths and new versions use unique object names.
- Confirm licence approval does not activate an asset; unverified audio cannot be retrieved through `audio-asset-access`.
- Confirm a fully verified fixture can be activated only after technical and licence review, then test signed preview/download and cross-user access.
- Run TypeScript/Deno checks and Supabase security/performance advisors before merge/deploy.

No production audio upload or end-to-end test is claimed by this source change alone.
