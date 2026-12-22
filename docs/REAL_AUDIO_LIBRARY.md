# TIKORA Real Audio Library — Implementation and Operations

## Delivered in this change
- A relational asset catalogue with original filename, source name and exact source page, storage path, MIME type, size, duration, sample rate, channels, SHA-256, categories, licence name/version/URL, attribution, copyright owner, commercial-use/redistribution/modification flags, verification timestamps, status and version.
- Database activation guard: an asset cannot be active unless it is marked verified, licence/download/file verification timestamps exist, and commercial use plus redistribution are explicitly permitted.
- Private `tikora-audio` Storage bucket, 25 MiB object cap, allow-listed audio MIME types, and read policy tied to active verified catalogue records.
- Per-user, per-category sound preference table with owner-scoped RLS.
- Typed client helpers for catalogue search, signed preview URLs, user preference reads/writes and upload metadata checks.
- Settings and Privacy audio browser with category selection, text search, preview, and saved sound selection.

## Audio categories
Telephone ringtones; incoming video-call ringtones; notifications; messaging alerts; human voices/reactions; laughter/cheering/applause; animals/wildlife; vehicles/engines; instruments; environment/weather; footsteps/movement; household/everyday; virtual gifts; celebrations/parties; cultural/traditional instruments; Jamaican/Caribbean recordings; interface feedback.

## Source review policy
The supplied 80 discovery sites are leads, not a blanket licence. Inspect the specific asset page and the licence applicable to that exact file. Do not assume a site's free tier permits commercial use or redistribution. Do not scrape or bypass logins, paywalls, subscription gates or download restrictions. BBC Sounds, streaming platforms and archives must be assessed item-by-item; public availability does not itself grant redistribution rights.

## Required ingestion checklist
For every file:
1. Capture the exact source and download page URL and original filename.
2. Save a copy of the applicable licence text/version and attribution instructions.
3. Confirm explicit commercial-use and redistribution permission; reject unclear or incompatible rights.
4. Download through the source's permitted mechanism; record UTC download date.
5. Probe the real file with a decoder (e.g. ffprobe) and record format, MIME, duration, sample rate and channel count.
6. Decode/play the file to confirm it is readable; scan with available malware tooling.
7. Compute SHA-256 from the final stored bytes; detect duplicates by hash.
8. Store the original in the private bucket and register metadata.
9. Verify that the object is readable through the intended authenticated signed-URL flow.
10. Mark verified/active only after the full checklist passes.

Edits such as trimming, normalization, denoising and format conversion are allowed only when the underlying source recording is authentic and the licence permits modification. Keep the original file and record each derived version separately with its own checksum and lineage.

## Existing synthetic cue
`src/lib/gift-sounds.ts` generates oscillator tones. It remains a synthesized cue and must not be represented as an authentic recording. The new real-audio catalogue does not silently convert or relabel it.

## Not yet complete / production blockers
- No source files have been acquired or individually licence-cleared in this change.
- No ingestion/admin workflow has been implemented.
- No malware scanning or server-side media-probing pipeline has been deployed.
- The SQL migration is committed to this feature branch but has not been applied to the production Supabase database.
- No live signed-URL preview or saved-preference test can pass until the migration is deployed and verified assets are ingested.
- The Settings browser currently lists only active verified assets; it will correctly show an empty state until the first asset passes the publication gate.
- Native mobile notification and incoming-call sound routing still requires platform-specific integration and device testing.
- Existing oscillator-based gift cues remain separate pending replacement with licensed real recordings.

## Acceptance report status
Implementation foundation: committed to feature branch.
Assets acquired: 0.
Assets licence-verified: 0.
Assets installed: 0.
Assets playback-tested in production: 0.
Audio categories populated: 0 of 17.
Production migration: pending.
PR, merge and deployment: pending CI and review.
