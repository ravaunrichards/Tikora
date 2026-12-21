# TIKORA Central Audio Asset Library

This directory defines the canonical lifecycle, taxonomy and provenance layout for TIKORA audio assets. It is a metadata and storage-organization scaffold, **not evidence that any recordings have been acquired, approved, or installed**.

## Storage boundary

- Keep binary audio out of Git. The local folder layout documents the lifecycle; production object bytes belong in the private Supabase Storage bucket `tikora-audio` after the audio-library database migration is reviewed and deployed.
- The proposed catalogue record is `public.audio_assets`; its primary key `id` stores the same UUID as `asset_id`. `storage_path` is the object key inside the private bucket. Do not create or assume a live database row until the migration is applied.
- The `metadata/manifest.json` is a repository-side index/ingestion contract. The database catalogue is authoritative for runtime publication and access.
- Never place credentials, private URLs, user data, or unlicensed source media in this repository.

## Lifecycle layout

```text
audio-library/
  originals/<category>/<asset_id>/<asset_id>_v001.<ext>
  approved/<category>/<asset_id>/<asset_id>_v001.<ext>
  processed/<category>/<asset_id>/<asset_id>_v002.<ext>
  previews/<category>/<asset_id>/<asset_id>_preview_v001.<ext>
  rejected/<category>/<asset_id>/<asset_id>_v001.<ext>
  metadata/
    assets/<asset_id>.json
    manifest.json
    asset-record.schema.json
    asset-record.template.json
  licenses/<asset_id>/...
  attributions/<asset_id>.md
  checksums/<asset_id>_v001.sha256
  version-history/<asset_id>.jsonl
```

Each lifecycle directory contains the same 17 category folders. The checked-in `.gitkeep` files preserve the empty structure; they are not audio assets.

## Category IDs

The canonical IDs below match the category constraint in the unified audio-library migration. Use IDs, not display labels, in metadata and database records.

- `ringtones` — **Telephone ringtones**: Authentic mechanical or electronic telephone ringing recordings.
- `video_call_ringtones` — **Incoming video-call ringtones**: Distinct incoming video-call alert recordings.
- `notifications` — **Notifications**: General app and system notification recordings.
- `messages` — **Messaging alerts**: Message sent, received and messenger alert recordings.
- `voice_reactions` — **Human voices and reactions**: Authentic human vocal reactions and short voice cues.
- `laughter_applause` — **Laughter, cheering and applause**: Real audience laughter, cheering and applause recordings.
- `animals_wildlife` — **Animals and wildlife**: Authentic animal and wildlife field recordings.
- `vehicles_engines` — **Vehicles and engines**: Real vehicle, engine and transport recordings.
- `instruments` — **Musical instruments**: Acoustic instrument recordings with documented provenance.
- `environment_weather` — **Environment and weather**: Rain, wind, thunder and environmental field recordings.
- `footsteps_movement` — **Footsteps and movement**: Real footsteps, movement and surface interaction recordings.
- `household` — **Household and everyday**: Everyday household objects and domestic activity recordings.
- `virtual_gifts` — **Virtual gift effects**: Authentic physical sound recordings selected for virtual gift cues.
- `celebrations` — **Celebrations and parties**: Real celebration, party and festive crowd recordings.
- `cultural_traditional` — **Cultural and traditional instruments**: Documented cultural and traditional instrument recordings.
- `jamaican_caribbean` — **Jamaican and Caribbean recordings**: Recordings with verifiable Jamaican or Caribbean provenance.
- `interface_feedback` — **Interface feedback**: Authentic recorded clicks, switches, taps and physical controls.

## Asset identity and naming

- Assign one immutable UUIDv4 `asset_id` to each distinct source recording. Use the same ID in `metadata/assets/<asset_id>.json`, the database `audio_assets.id`, licence and attribution folders, checksum records and version history.
- File names use `<asset_id>_v<NNN>.<ext>`; previews use `<asset_id>_preview_v<NNN>.<ext>`. Use lowercase extensions derived from the detected media format, not guessed from the source name.
- Keep the exact source filename in `source.original_filename`. Never rename the provenance value to match the managed filename.
- Never overwrite an existing object. New derivatives or replacements receive a new version number and a new immutable object key. Originals are write-once and never edited in place.
- A processed derivative gets its own asset/version record and must reference `parent_asset_id` and the source checksum. Keep the original source unchanged.
- Calculate SHA-256 from the final bytes. A matching hash is a duplicate: do not install a second copy. Attach additional source/provenance evidence to the existing record for review instead.
- The database's unique `sha256` and `storage_path` constraints are the final duplicate/overwrite guard once the migration is deployed.

## Required provenance and publication gate

Every acquired item must have a metadata JSON record containing: UUID, category IDs, original filename, exact source and download page URLs, provider/uploader, UTC acquisition timestamp, byte size, detected MIME/codec, duration, sample rate, bit depth when available, channel count, SHA-256, licence name/version/URL and retained licence evidence, attribution text/requirements, modification/commercial/redistribution permissions, verification status, and version lineage.

Allowed lifecycle statuses: `pending`, `approved`, `verified`, `rejected`. A file is not publishable merely because it is in the `approved/` directory. Runtime activation requires the database publication gate: verified file and licence evidence, explicit commercial-use and redistribution permission, and successful playback/decoder checks. Rejected and held items remain inaccessible to users.

## Operational workflow

1. Register a UUID and metadata record before acquisition; preserve the source filename and exact URLs.
2. Acquire only through a source-authorized download route and save the untouched bytes to `originals/`.
3. Run Phase 7 technical validation, listen/play the complete file, compute SHA-256, and retain the QC report.
4. Record the exact licence evidence and attribution instructions. Reject non-commercial, unclear, or incompatible terms for commercial distribution.
5. Move/copy the same immutable bytes into `approved/` only after the licence and QC gates pass. Do not imply that a directory move itself grants approval.
6. Generate previews and processed derivatives separately, with lineage and their own checksums.
7. Upload approved objects to the private storage bucket using create-only semantics; register the matching database row and verify authenticated signed-preview access.
8. Reconcile manifest, object storage and database records. Any missing or mismatched object is a failed integrity check.

## Current baseline

- Categories defined: 17.
- Lifecycle states scaffolded: 5.
- Metadata/provenance areas scaffolded: 5.
- Audio files acquired by this Phase 8 change: 0.
- Files verified or approved by this Phase 8 change: 0.
- Database migration applied by this Phase 8 change: no.
- Production storage objects created by this Phase 8 change: 0.
