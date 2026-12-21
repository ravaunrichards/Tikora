# TIKORA Phase 16 — Automated Audio Resource Verification

## What is verified

The live worker enumerates every immutable audio version with `acquired_at` set. It downloads each private object using the Supabase service client, writes it to a private temporary file, and independently checks:

1. Object/file exists and is non-empty.
2. Local file can be read completely and matches the registered byte size.
3. FFprobe identifies an audio stream and a container compatible with the declared MIME type.
4. Actual duration matches stored duration within max(500 ms, 2%).
5. Actual sample rate matches stored sample rate.
6. Actual channel count matches stored channel count.
7. FFmpeg decodes the entire audio stream with `-xerror` to a null output.
8. SHA-256 of the downloaded bytes matches the immutable version digest.
9. Catalogue metadata, immutable version metadata, provenance fields and category links are consistent.
10. A licence record is verified, has a verification timestamp, permits commercial use and redistribution, and has required attribution evidence.
11. The private Storage object can be downloaded by the trusted verification worker.
12. The AudioLibrary adapter exists; event-specific production integration is checked against known callsites for telephone/video-call ringtones, notifications, messages, voice reactions, virtual gifts and interface feedback.

A successful Storage response is only the storage-accessibility check. It is never used as playback proof. Playback evidence means a full local decoder pass by FFmpeg. It does not prove that a particular browser, mobile OS, speaker, notification subsystem or LiveKit session played the sound.

## Separate lifecycle states

The immutable version stores one current lifecycle state:

| State | Meaning |
|---|---|
| Discovered | Asset/version record exists. |
| Licence pending | Licence evidence exists but has not passed review. |
| Licence approved | A timestamped licence review permits commercial use and redistribution. |
| Acquired | Original bytes are registered and acquisition timestamp exists. |
| Validated | All mandatory physical-file, metadata, licence, storage and catalogue-integration checks passed in a persisted run. |
| Catalogued | Validated version has at least one registered category link. |
| Installed | An installation record exists with status installed. |
| Playback tested | Full FFmpeg decode passed for this exact immutable version. |
| Production integrated | Installation and decode checks passed and every applicable category has an actual production event callsite verified. |

The technical `verification_status` remains separate from the lifecycle state. The worker sets it to `verified` only after all mandatory checks pass. A failed asset never becomes validated. It does not auto-activate an asset; Phase 15 malware attestation and Phase 14 licence/activation controls remain separate gates.

## Commands

CI uses a synthetic generated one-second PCM WAV to validate the verifier implementation:

```bash
npm run audio:verify:self-test
```

This self-test checks FFprobe metadata, a full FFmpeg decode, file readability and a checksum corruption guard. It does not inspect production audio.

To verify all acquired versions in a configured Supabase project:

```bash
SUPABASE_URL="https://YOUR_PROJECT.supabase.co" \
SUPABASE_SERVICE_ROLE_KEY="YOUR_SERVICE_ROLE_KEY" \
npm run audio:verify
```

Run this only from a trusted worker/administrator environment. Never place the service-role key in frontend configuration, commit it, or paste it into chat. The worker requires `ffprobe` and `ffmpeg` on PATH. It creates a run record, saves individual check evidence, updates lifecycle state only after required evidence passes, and prints/stores a JSON report. A non-zero exit code indicates one or more failed assets or a missing live configuration.

## Reporting and scheduling

The database stores run status, start/end timestamps, aggregate counts, per-asset/per-version check results, observed values, sanitized error codes, full JSON report and latest lifecycle state. The admin console exposes recent run reports.

A daily GitHub Actions workflow is scheduled at 04:17 UTC. It runs the live scan only when repository secrets `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are configured; otherwise it explicitly skips and records a workflow notice. When configured, it uploads the JSON report as a 30-day workflow artifact. The schedule does not deploy the migration or create missing production assets.

## Integration scope and known gaps

- The seven event categories listed above are checked against concrete source callsites. A category without a matching production callsite does not qualify for `production_integrated`.
- The other ten content-oriented categories can be catalogued and previewed in AudioLibrary, but do not currently have event-specific production integration callsites in the inspected source. Their event-integration check remains failed/not integrated rather than being assumed complete.
- The worker's decoder test is not real device/browser playback. Browser and native device playback still need device-level test automation.
- The storage check uses privileged worker credentials. It does not replace anonymous-denial, cross-user RLS, signed-URL and client playback tests.
- The workflow self-test uses synthetic audio only. No real production assets are asserted to exist.
- No live asset report can be produced until the Phase 16 migration is applied and the live command is run with approved credentials and acquired objects.
- No malware scanning is repeated by this worker; Phase 15 clean-scan attestation remains a separate activation/delivery prerequisite.
- A passing verification run does not establish that an asset is legally licensed beyond the accuracy of its recorded licence evidence and review.

## Deployment order

Apply the Phase 16 migration after Phases 9, 10, 14 and 15. Deploy the updated catalogue API and admin UI, install FFmpeg/FFprobe on the trusted verification worker, then run `npm run audio:verify`. Configure a scheduled run through the approved worker scheduler only after a manual run and report review.
