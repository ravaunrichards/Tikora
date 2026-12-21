# TIKORA Phase 15 — Audio Security, Privacy & Performance

## Scope

This phase hardens the Phase 9–14 audio catalogue and signed-delivery paths. It adds per-user API throttling, bounded JSON request parsing, malware-scan attestations, stricter private-storage policy predicates, response hardening headers, and admin-visible scan history.

## Implemented controls

- Authenticated user identity is validated with Supabase Auth before audio API work.
- Every audio catalogue action is rate-limited through a service-role-only atomic fixed-window RPC. Upload initialization/completion are capped at 5 requests per user per hour; preference writes at 30/minute; admin actions at 60/minute; general reads at 120/minute. Signed previews are capped at 60/minute and downloads at 20/minute.
- Request JSON bodies are streamed and bounded (16 KiB for catalogue API; 4 KiB for signed access); content type must be application/json.
- Upload remains database-admin-only, single-use, identity-bound, expiring and non-overwriting. Storage is constrained to 25 MiB and an audio MIME allowlist. Completion checks stored MIME metadata, file signature, exact size and server-computed SHA-256; duplicate hashes are rejected.
- Optional malware scanning is configured with server-only `AUDIO_MALWARE_SCAN_URL`, `AUDIO_MALWARE_SCAN_TOKEN`, and optional `AUDIO_MALWARE_SCAN_NAME`. The scanner endpoint must be HTTPS, has a 15-second timeout, and must return JSON `{"status":"clean"}` or `{"status":"infected"}`. Tokens are never returned to clients or logged.
- If the scanner is not configured, the file is marked `not_scanned` and remains pending. It cannot be activated or delivered. Scanner errors fail closed and remove the staged object; infected files are rejected and removed.
- A clean scan is tied to the immutable version SHA-256. The activation RPC, signed URL endpoint, catalogue metadata, preferences and Storage RLS require a matching clean scan record.
- The `tikora-audio` bucket is explicitly kept private, has a 25 MiB limit and an audio MIME allowlist. Authenticated Storage SELECT requires the current verified version, matching checksum, clean malware scan and approved commercial/redistribution licence. No authenticated insert/update/delete policy is added.
- Signed delivery validates the caller JWT, caps URL lifetime at 10 minutes, checks the version/licence/scan and audits URL issuance. Responses use no-store and security headers.
- Admin asset details display malware scan status, scanner name, digest and timestamp. Administrators can rescan immutable stored versions; the operation rechecks size, signature and SHA-256 before calling the scanner, and quarantines the current asset on an infected or integrity-failed result. Storage report includes scan counts.
- Rate-limit counters are keyed to authenticated user and action; no forwarded-IP header is trusted.

## Scanner contract and deployment configuration

The scanner service receives the raw audio bytes as the POST body with the declared content type, an Authorization bearer token, and `X-Content-SHA256`. It must return JSON with a definitive `status` value of `clean` or `infected`; optional `reportSha256` must be a lowercase SHA-256 digest. Configure these secrets in the Supabase Edge Function environment, not in the repository or client.

**Important:** No scanner provider or production secrets are assumed to exist. Until the scanner is configured and a clean scan is recorded, no version can be activated or played. A scanner response is only as trustworthy as the configured scanner service and its operational controls.

## Performance and monitoring

- API throttling prevents unbounded per-user request bursts.
- Request bodies and upload objects have explicit size ceilings.
- Signed URLs are short-lived and never cached by the API response.
- Malware scan records and existing integrity/download events are available to administrators.
- Supabase Edge Function logs capture sanitized failure categories; credentials and signed URLs are not logged.
- Rate-limit counters need periodic retention cleanup. This migration creates the indexed counters but does not assume pg_cron or install a scheduled job.

## Verification

Automated static contract tests cover request limits, rate limits, admin-only upload, file-size/MIME/signature/hash checks, malware fail-closed behavior, clean-scan activation/delivery gates, private bucket policy, own-user preference RLS and signed URL limits.

These tests do not replace live Supabase RLS/storage tests, malware-provider integration tests, load tests, or production monitoring. Those require applying the migration and deploying Edge Functions in a controlled Supabase environment with a configured scanner and test accounts.

## Unresolved findings / release gates

1. **Scanner provider not configured or live-tested:** uploads can be staged as `not_scanned`, but remain unavailable. Configure a trusted HTTPS scanner and test clean, infected, timeout and malformed-response cases.
2. **No FFmpeg/FFprobe media parsing in this phase:** signatures and MIME metadata do not prove codec validity, duration or decoder safety. Retain the separate technical-verification gate.
3. **No malware scan of historical stored objects:** legacy versions have no clean attestation and are intentionally blocked from activation/delivery until scanned.
4. **No live production RLS/storage tests:** validate anonymous denial, cross-user denial, authenticated read of only clean active versions, and admin-only upload/replacement in a disposable Supabase project before production rollout.
5. **No load/performance test:** rate-limit behavior and query latency need controlled concurrency testing; no production latency or throughput claim is made.
6. **Rate-limit retention:** schedule cleanup of old `audio_api_rate_limits` rows using the deployment's approved scheduler.
7. **No automated malware service health monitor:** scanner failures fail closed and are logged, but provider uptime/latency alerting must be configured operationally.
8. **No proof of browser background playback or device-level delivery:** this phase does not change browser/OS notification restrictions or LiveKit audio tracks.

## Deployment order

Apply Phase 15 migration only after Phases 9, 10 and 14 migrations are present. Deploy both Edge Functions together. Configure scanner secrets before expecting uploads to pass malware gating. Run the live security matrix before enabling asset activation in production.
