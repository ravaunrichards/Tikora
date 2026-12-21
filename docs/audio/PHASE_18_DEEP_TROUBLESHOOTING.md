# TIKORA Phase 18 — Deep Audio Troubleshooting & Repair

## Scope

The live auditor inventories every row in \`audio_assets\` and \`audio_asset_versions\`, including assets without version records and versions that have not been acquired. It inspects category links, licence reviews, required attribution, malware-scan attestations, installation records and current-version references.

For acquired versions with safe metadata, it downloads the private \`tikora-audio\` object using the service-role worker, checks file readability and byte count, computes SHA-256, probes container/codec/duration/sample rate/channels with FFprobe, and performs a complete FFmpeg decode. It reports duplicate SHA-256 groups but never deletes or merges assets automatically.

## Run

Use a trusted non-production or approved operations environment with Node dependencies, FFmpeg and FFprobe installed:

\`\`\`bash
SUPABASE_URL="https://YOUR_PROJECT.supabase.co" \\
SUPABASE_SERVICE_ROLE_KEY="YOUR_SERVICE_ROLE_KEY" \\
npm run audio:troubleshoot
\`\`\`

The report is written to \`artifacts/audio-phase-18-troubleshooting.json\`. Never commit or paste service-role credentials. The service-role key is used only by this trusted operator process, never by browser code.

## Controlled repair mode

\`\`\`bash
SUPABASE_URL="https://YOUR_PROJECT.supabase.co" \\
SUPABASE_SERVICE_ROLE_KEY="YOUR_SERVICE_ROLE_KEY" \\
npm run audio:troubleshoot:repair
\`\`\`

Repair mode only quarantines an active current asset when its stored object cannot be downloaded or its actual bytes fail physical integrity checks. The update includes both asset ID and current-version ID as compare conditions to avoid quarantining a concurrently replaced version. It does not delete objects, rewrite checksums, invent metadata/licences, approve rights, mark malware scans clean, or silently merge duplicates. All quarantines are written to the report.

## Checks and interpretation

- \`passed\`: the specific database or physical check completed successfully.
- \`failed\`: a concrete integrity or record problem was found.
- \`blocked\`: the check could not safely run (for example, a version has not been acquired).
- \`warning\`: a duplicate hash group needs human review; no data is removed.
- A report with failures exits non-zero. A report with blocked checks is partial and also exits non-zero.
- The audit reports asset rows without version records, orphan version rows, missing category links, stale current-version references, asset/version metadata mismatches, missing or unapproved licences, missing attribution, missing digest-matched clean malware attestations, inaccessible objects, invalid audio files, metadata mismatches and checksum mismatches.

## Repair boundaries

The audit can quarantine a physically broken active current version. It cannot reconstruct missing source bytes, infer a licence, manufacture an attribution, decide ownership, fix external provider credentials, deploy migrations, or certify real-world speaker output. Those findings require a source-backed replacement, human rights review, environment correction, or device/event test. Duplicates are reported for review and are not automatically removed.

## Known limits

The first pass does not recursively enumerate every object in the Storage bucket, so objects with no database reference require a separate bucket inventory. Browser/OS playback, lock-screen notifications, physical Android/iOS, Bluetooth routing, call interruption and LiveKit track audio require configured test identities and device/event fixtures. A stored malware scan and licence review are recorded attestations, not independent proof of scanner quality or legal rights.
