# TIKORA Phase 17 — Complete End-to-End Audio System Testing

## Purpose

Run real application workflows against an explicitly approved recording and a dedicated test environment. The suite does not count source-code inspection, an HTTP 200 response, or a synthetic WAV as proof of end-user playback.

## Automated command

```bash
npm ci
npm install --no-save --package-lock=false playwright
npx playwright install --with-deps chromium
npm run test:e2e:audio
```

The runner requires FFmpeg and FFprobe on PATH and the following environment values:

- `TIKORA_E2E_APP_URL`: deployed TIKORA web application URL.
- `SUPABASE_URL` and `SUPABASE_ANON_KEY`: public Supabase project connection values.
- `TIKORA_E2E_AUDIO_ASSET_ID`: UUID of one genuinely acquired, approved, malware-scanned, active recording.
- `TIKORA_E2E_USER_EMAIL` / `TIKORA_E2E_USER_PASSWORD`: dedicated standard user.
- `TIKORA_E2E_SECOND_USER_EMAIL` / `TIKORA_E2E_SECOND_USER_PASSWORD`: a second distinct standard user.
- `TIKORA_E2E_ADMIN_EMAIL` / `TIKORA_E2E_ADMIN_PASSWORD`: dedicated TIKORA administrator.

Use disposable, non-customer accounts. The primary test user's preference for the selected category is restored after the test. Use an isolated non-production project for any future gift, call or live-stream transaction fixtures. Never supply service-role credentials to this test runner.

## Test evidence

When configured, the runner individually reports:

| Test | Evidence |
|---|---|
| Test identities | Three distinct authenticated identities |
| Catalogue | All 17 required enabled categories |
| Search | Exact approved asset returned by unfiltered and title search |
| Metadata/licence/version | Active availability, approved licence and immutable version metadata |
| Preview/storage | Authenticated signed URL, downloaded bytes and object size |
| SHA-256 | Actual downloaded bytes match immutable version digest |
| Decoder playback | FFprobe stream metadata and full FFmpeg decode |
| Authentication | Anonymous preview request is denied |
| Authorization | Standard user cannot read administrator verification reports |
| Negative inputs | Invalid asset identifier and unknown asset are rejected |
| Preferences/database | Save, read-back, second-user isolation and restoration |
| Version history | Administrator can inspect immutable version history |
| Verification reports | Administrator can read persisted verification runs |
| Desktop UI | Browse category, search recording, play it, observe browser media events, select it |
| Mobile UI | Same workflow in Chromium with Pixel 7 viewport/touch emulation |

The browser tests instrument the HTML media element and require a resolved play promise, a `playing` event and time progression. This is stronger than checking a preview URL, but it is still browser-emulated playback, not proof of physical speaker output.

## Event-driven workflows not yet certified

The following require isolated event fixtures and receiver-side playback instrumentation. The runner records these as **blocked**, not passed, until those fixtures exist and actually execute:

- Notification event delivery.
- Messaging event delivery.
- Incoming audio-call delivery.
- Incoming video-call delivery.
- Virtual-gift event delivery.
- Reaction event delivery.
- LiveKit live-stream audio integration.

These tests need separate sender/receiver identities and real workflow triggers. Gift tests additionally require a disposable transaction-safe wallet environment. Call and LIVE tests require disposable LiveKit rooms and track-level observation. Do not simulate success by calling the preview endpoint.

## Platform coverage and limits

- Desktop: headless Chromium on the GitHub Actions Linux runner.
- Mobile: Chromium using Playwright's Pixel 7 device profile and touch/viewport emulation.
- Not covered by this workflow: physical Android hardware, native Capacitor audio output, iOS/iPadOS Safari, Bluetooth/headset routing, lock-screen/background notification delivery, suspended browser tabs, OS-level interruption/focus behavior, and real speaker volume.
- LiveKit room audio must be checked independently from audio-library preview playback.

## Reports and exit status

The JSON report is written to `artifacts/audio-e2e-report.json` by default and uploaded by the manual GitHub Actions workflow for 30 days. Each test is `passed`, `failed`, or `blocked`, with duration and sanitized evidence/error details.

The command exits non-zero if any test fails or remains blocked. A blocked event workflow is not a successful Phase 17 certification. Missing credentials or approved asset IDs also produce an explicit blocked report. The workflow is manual-dispatch only and does not deploy migrations, change production preferences permanently, send real gifts, or initiate real customer calls.

## Release acceptance

Phase 17 is complete only when:
1. A real approved production-equivalent asset is configured and all catalogue, metadata, licence, preview, storage, checksum, decoder and preference tests pass.
2. Desktop and supported mobile browser workflows pass with observable playback and preference selection.
3. Access-control and negative-path tests pass.
4. Every required notification, message, call, video-call, gift, reaction and LiveKit workflow has a successful receiver-side execution record, or is explicitly documented as unsupported on that platform.
5. The report is reviewed and no regression is introduced to existing creator media, post soundtracks, calls, LiveKit tracks, gifts, or notification delivery.

No live production E2E result is claimed merely because the test harness or CI contract tests pass.
