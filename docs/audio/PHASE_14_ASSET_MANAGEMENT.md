# TIKORA Phase 14 — Audio search, categories and asset management

## Scope

Adds an administrator-only audio asset management console to Settings and extends `audio-catalog-api` with privileged catalogue, metadata, category, integrity, activation, installation-health and download-history operations. All privileged actions call the database-backed `is_tikora_admin()` check before using the server-side service client.

## Management capabilities

- **Catalogue/search/filtering:** administrator view includes pending, approved, verified, rejected, active, inactive, quarantined, withdrawn and unavailable states, category filtering, title/source search and pagination limit.
- **Categories:** view the category registry and enable/disable existing categories or update their display name and description. Stable category IDs and historical asset links are retained.
- **Asset details:** source/provenance, categories, current version, technical metadata, checksum, licence permissions, attribution, review status and timestamps.
- **Licence review:** administrators can approve or reject a licence record. Approval requires both commercial-use and redistribution permissions. Licence review does not technically verify or activate the recording.
- **Attribution:** displays and edits per-version creator/required-credit records alongside immutable source and licence references.
- **Duplicate detection:** SHA-256 duplicate lookup is available; upload completion also hashes stored bytes and rejects duplicate content before registration.
- **File integrity / broken-file checks:** administrator-triggered check downloads the stored object server-side, computes SHA-256 from actual bytes, checks expected size and declared container signature, and records an immutable audit row. A missing/corrupt current version is quarantined and deactivated. A failed historical version check does not disable a different current version.
- **Downloads:** administrator can inspect preview/download URL issuance and confirmed-download event records. An issued signed URL is not represented as a completed download.
- **Replacement/version history:** replacement upload uses the Phase 10 single-use signed upload session and a new unique object path. The old version and references are preserved. The new version remains pending until independent technical and licence review; it does not replace the active version automatically.
- **Activation/deactivation:** activation calls the service-role-only `set_current_audio_asset_version` procedure. It requires an acquired version, completed technical verification and a verified commercial redistribution licence. Deactivation withdraws the asset but preserves version, licence, attribution, installation and preference history.
- **Installation:** records per-platform installation state; only the current active approved version can be recorded as installed.
- **Operational state:** `unknown`, `operational`, `degraded` or `offline` is tracked separately from installed status. The current interface records an administrator-attested health check; it is not an automated device probe.

## Database migration

Apply `supabase/migrations/20261221160000_audio_asset_management.sql` after the Phase 9 and Phase 10 migrations. It adds `audio_asset_integrity_checks` and operational-health columns to `audio_asset_installations`. Integrity-check records are inaccessible to anon/authenticated clients; the Edge Function service role writes and reads them.

## State definitions

| State | Meaning |
|---|---|
| Acquired | Original bytes were successfully uploaded and registered; the version has `acquired_at`. |
| Approved | A review state only; it is not equivalent to technical verification or activation. |
| Verified | Technical verification status on the immutable version, with `verified_at`. Phase 14's byte check verifies size, checksum and container signature only; it does not run FFmpeg/FFprobe. |
| Licence verified | The version has a reviewed licence allowing commercial use and redistribution. |
| Installed | An administrator records that a specific version is installed on a platform/target. |
| Operational | Separate health state and check timestamp; currently admin-attested, not automatically observed. |

## Important limitations and safe handling

- No actual acquired production recordings are currently known to be present; catalogue results must come from database rows, never seeded demo assets.
- Upload metadata duration/sample rate/channels are declarations until a trusted FFmpeg/FFprobe worker independently validates them. Byte checksum and file signature checks do not prove a decodable, operational audio file.
- The management UI does not mark a file verified merely because its integrity check passes.
- Existing asset IDs remain stable across replacements. Version object paths are unique and are never overwritten.
- The existing public user search remains restricted to active, available, verified recordings with a verified commercial redistribution licence.
- Existing creator media, post soundtracks, gift transaction logic, LiveKit tracks, and the `tikora-media` / `tikora-replays` buckets are unchanged.
- The download event feed distinguishes URL issuance from confirmed download. It does not claim proof of playback.
- Production database migration, actual asset/file management, real storage checks, and deployment are not performed by this PR.

## Verification plan

1. Apply migrations in a disposable Supabase project with the prerequisite Phase 3/9/10 schema and private bucket.
2. Verify non-admin calls to every `admin_*` action return 403; verify signed-in ordinary users can still only search active, available, verified/licensed recordings.
3. Register a real test audio fixture via the signed upload flow; independently compute SHA-256 and compare it with the stored version and checksum row.
4. Test duplicate bytes, missing objects, size mismatch and signature mismatch; verify audit rows and quarantine behavior for the current version only.
5. Test licence review decisions, including blocked approval when commercial use or redistribution is false.
6. Test new version upload, immutable history, unchanged asset ID/preferences, and activation refusal while either technical or licence verification is pending.
7. Test category filters and enable/disable behavior; test installation status and separate operational-state history.
8. Verify signed preview/download URL events and confirm that URL issuance is not counted as a completed download.
9. Run contract tests, TypeScript checks, Supabase SQL tests, Edge Function checks and browser/admin authorization tests.

No database-backed runtime test, actual recording verification, production migration, merge or deployment is claimed here.
