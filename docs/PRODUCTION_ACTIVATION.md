# Tikora Production Activation Checklist

This checklist records the live production state and the remaining provider-owned setup. Do not put secret values in source control, the browser bundle, issue comments or chat messages.

## Verified production baseline

- Supabase project: `wqakxkumflxptmhwktoz`.
- The production database records 82 migrations. The repository contains 84 timestamped migration files in this branch: the 82 applied version/name pairs have been reconciled, with two intentionally pending migrations (the coin-package seed and the LIVE cleanup private-header follow-up). Do not run a blind hosted migration push; review and sequence both pending migrations through the normal release process.
- The canonical application schema is `public`; 75 public tables were returned by the connected project inventory and all 75 have RLS enabled.
- Storage currently contains two private buckets: `tikora-media` (25 MB per file) and `tikora-replays` (50 MB per file). The per-bucket limits are verified at 25 MB and 50 MB respectively. The current project plan and global upload limit were not returned by the connected project metadata; verify both in Supabase Billing/Storage before enabling full-length recordings.
- All 17 deployed Edge Functions currently report `ACTIVE`. Their deployed `verify_jwt` settings match `supabase/config.toml`; the two LiveKit functions with gateway verification disabled perform caller-session validation with `auth.getUser()` inside their handlers. See [MAINTENANCE_STATUS.md](MAINTENANCE_STATUS.md) for the authentication boundary and function inventory.
- Render production site: [https://tikora-88n5.onrender.com](https://tikora-88n5.onrender.com). The live service has `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` and `VITE_TIKORA_DEMO_MODE=false`; its production build completed successfully.
- Vault currently contains `tikora_app_url`, `tikora_live_room_cleanup_token`, `tikora_live_room_cleanup_token_sha256`, `tikora_stories_cleanup_token`, `tikora_stories_cleanup_token_sha256` and `tikora_supabase_publishable_key`. Secret values are not exposed in this document.
- The connected inventory returned 1 profile, 1 wallet, 101 live rooms, 101 live participants, 1,699 gift catalogue rows, 7 active top-up packages and 8 top-up orders. Gift events, video gift events, wallet transactions, posts, stories and notifications returned zero rows at audit time. These counts do not classify existing records as sample or production user data.
- No critical-severity items were returned in the connected advisor snapshot, but several warnings require review: six anonymously executable and 70 authenticated-executable SECURITY DEFINER functions; leaked-password protection disabled; 12 RLS-enabled tables with no policies; `pg_net` installed in `public`; and 77 unused-index notices. Do not assume all flagged functions are vulnerabilities or all no-policy tables are misconfigured. Review each function's grants and authorization checks, verify intended table access, enable leaked-password protection after confirming Auth policy, and assess extension placement. Do not drop indexes solely because they are currently unused.

## Expired-story cleanup — configured and live-tested

- `pg_cron` and `pg_net` are enabled.
- `tikora-cleanup-expired-stories` runs every 15 minutes.
- `tikora-cleanup-stale-live-rooms` runs every minute.
- The story-cleanup scheduler uses its Vault-backed bearer token. The stale-LIVE scheduler sends its opaque token in the dedicated `x-tikora-cleanup-token` header (not the Supabase `Authorization` header). Both Edge Functions verify the SHA-256 digest through service-role-only RPCs.
- No `STORIES_CLEANUP_SECRET` Edge Function environment variable is required.
- The historical production test recorded HTTP 200 for a valid story-cleanup token and HTTP 401 for an invalid token. The stale-LIVE scheduler was reconfigured as job id 3 and verified to use the dedicated private header. Its latest function run reached LiveKit but returned an inventory error (`invalid API key`); no database room rows were changed by that failed inventory request.
- Keep the scheduler and Vault entries intact. Do not add a second scheduler or duplicate cleanup implementation.

## LiveKit — provider readiness to verify

Required Supabase Edge Function secrets:

- `LIVEKIT_URL` — the LiveKit server URL, typically a `wss://` endpoint.
- `LIVEKIT_API_KEY`
- `LIVEKIT_API_SECRET`

A production authenticated LIVE test on 2026-12-29 at 21:35 UTC recorded `token_received`, `signal_connected`, `livekit_connected`, `camera_published`, `microphone_published` and `room_activated`. The host then explicitly requested disconnect at 21:37 UTC. This confirms the existing LiveKit credentials and one host publishing path were working during that test. Re-run the provider-health check and test viewer playback, co-host/Multi-Guest publishing, reconnection and longer sessions before treating the entire LIVE stack as fully verified. This smoke test does not verify LiveKit Egress or recordings.

Functions that use these values:

- `livekit-token`
- `manage-live-participant`

After credentials are configured, test authenticated token issuance, two-host/co-host publishing, Multi-Guest publishing, participant removal, room ending, and one-to-one calls with real authorized accounts. No fake accounts or rooms were created for this audit. LiveKit recording/egress also requires a separately provisioned Egress service and storage configuration.

The public browser variable `VITE_LIVEKIT_URL` should be set to the matching LiveKit URL on the Render static site after the provider URL is known. Never put the API key or API secret in a browser variable.

## LiveKit Egress recordings — configuration and capacity verification required

The repository and production project now contain authenticated start/stop controls, a deployed signature-verified Egress webhook, private MP4 storage and owner-authorized playback. The production project must be configured before recordings can start:

- Migration 042 creates the private `tikora-replays` bucket with a 50 MB per-file cap. This cap is verified, but the current project plan and global upload maximum were not rechecked. Treat this bucket as short-test-only until the global limit, storage quota and Egress output sizes are verified.
- Before enabling full-length recordings, verify the current Supabase plan, global upload maximum, total Storage quota and expected Egress output sizes. Increase the global upload limit and `tikora-replays` bucket limit together only if the selected plan supports it. The existing `tikora-media` bucket remains capped at 25 MB for ordinary uploads.
- Create a server-only S3 access key and secret in Supabase Storage settings. These keys bypass Storage RLS; never expose them to the browser or commit them.
- Set Edge Function secrets:
  - `LIVEKIT_EGRESS_S3_ENDPOINT` — the HTTPS project Storage S3 endpoint ending in `/storage/v1/s3`.
  - `LIVEKIT_EGRESS_S3_REGION` — the project's Storage region (currently `ca-central-1`).
  - `LIVEKIT_EGRESS_S3_BUCKET` — `tikora-replays`.
  - `LIVEKIT_EGRESS_S3_ACCESS_KEY` and `LIVEKIT_EGRESS_S3_SECRET` — the generated Supabase Storage S3 credentials.
  - `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET` and `LIVEKIT_URL` — the existing LiveKit server credentials.
- Ensure the LiveKit project has Egress enabled. LiveKit Cloud includes Egress for eligible projects; self-hosted deployments must separately deploy and size Egress workers.
- Register or allow the per-egress webhook URL `https://wqakxkumflxptmhwktoz.supabase.co/functions/v1/livekit-recording-webhook` in the LiveKit project. The webhook is signature-verified with the same LiveKit API key and secret.
- `livekit-recording` is deployed with JWT verification enabled and `livekit-recording-webhook` is deployed with JWT verification disabled (LiveKit signs its webhook requests).
- Migration `20261218193706_042_livekit_egress_recordings.sql` has been applied to production; the new `live_recordings` columns and `live_rooms.recording_active` field are verified.
- The merged Edge Functions and migration are deployed. Keep the frontend activation gate disabled until the provider credentials, storage quota and real Egress flow are verified.
- Set the public Render/build variable `VITE_LIVEKIT_EGRESS_ENABLED=true` only after the migration, Edge Functions, S3 credentials and webhook have been verified. It defaults to `false` so a normal frontend deployment does not call an unavailable recording endpoint.
- Test a private camera LIVE and an audio-only LIVE with a real host account. Confirm MP4 upload, webhook completion, private access, one-hour signed playback, host stop and failure handling. Do not test by creating fake user accounts or synthetic wallet activity.

The S3 keys are server-side credentials with broad bucket access. Use a dedicated key and rotate it if exposed. Verify the current Storage quota and retention budget before enabling full-length recordings; this audit did not confirm the project's billing tier or total quota. Recording retention, deletion scheduling, highlight generation and clip editing are separate follow-up work and are not claimed as complete by this integration.
 
## PayPal — sandbox/live merchant credentials and webhook readiness to verify

Required Supabase Edge Function secrets:

**Sandbox:** `PAYPAL_SANDBOX_CLIENT_ID`, `PAYPAL_SANDBOX_CLIENT_SECRET`, `PAYPAL_SANDBOX_API_BASE=https://api-m.sandbox.paypal.com`, `PAYPAL_SANDBOX_WEBHOOK_ID`.

**Live:** `PAYPAL_LIVE_CLIENT_ID`, `PAYPAL_LIVE_CLIENT_SECRET`, `PAYPAL_LIVE_API_BASE=https://api-m.paypal.com`, `PAYPAL_LIVE_WEBHOOK_ID`.

Legacy `PAYPAL_*` aliases are supported for existing live deployments only; prefer explicit environment-specific secrets.

The public app URL is already stored in Vault as `tikora_app_url` and is read by the checkout and health functions through a service-role-only RPC. Do not add a duplicate `TIKORA_APP_URL` Edge Function secret. If the Render domain changes, update the Vault secret and re-run the health check.

The PayPal webhook callback URL is:

```text
https://wqakxkumflxptmhwktoz.supabase.co/functions/v1/paypal-webhook
```

For sandbox, use `https://wqakxkumflxptmhwktoz.supabase.co/functions/v1/paypal-webhook-sandbox`.

Subscribe each environment's webhook to `PAYMENT.CAPTURE.COMPLETED`. The provider-health endpoint checks sandbox and live OAuth credentials and webhook IDs separately. It does not create orders or charge a payment method.

The connected `wallet_topup_packages` table currently contains seven active USD packages, and custom purchases are enabled from 100 to 100,000 coins. The `wallet_topup_orders` table contains eight records. PayPal provider-health was not invoked in this audit, so verify merchant OAuth and the registered `PAYMENT.CAPTURE.COMPLETED` webhook before treating live checkout as ready. Do not alter prices or credit coins without an approved policy and verified capture.

## Android and Play Store release

- The Android/website delivery workflow built the installable debug APK, unsigned release APK and unsigned Play Store AAB successfully on main.
- Use the [Android and website delivery workflow history](https://github.com/ravaunrichards/Tikora/actions/workflows/android.yml) to inspect the latest successful main-branch run and its artifact for exact APK/AAB outputs and signing state before distribution.
- A signed Play Store release requires the owner's private keystore and these repository Actions secrets: `TIKORA_ANDROID_KEYSTORE_BASE64`, `TIKORA_ANDROID_KEYSTORE_PASSWORD`, `TIKORA_ANDROID_KEY_ALIAS` and `TIKORA_ANDROID_KEY_PASSWORD`.
- No signing keystore was configured during the last verified build, so the release APK was unsigned. The debug APK is installable for testing but is not a Play Store release.
- Never commit the keystore or its passwords. Keep a secure recovery copy; losing the signing key can prevent future app updates.

## Other provider-dependent features

- Push notification delivery is not configured. Browser/native incoming-call notifications require a real push provider and its server-side credentials.
- Livo controls currently store preferences; they do not represent a deployed AI voice/assistant service.
- LIVE recording, replay and highlight generation require LiveKit Egress and storage credentials; the recording UI alone does not establish those services.
- Support-agent triage, response notifications and in-app support replies require a separately deployed privileged support workflow.
- Creator cash conversion, revenue share and payouts are not implemented; gross gift coins are not withdrawable cash.

## Provider health check

The private `tikora-provider-health` Edge Function uses the same Vault-backed internal bearer verification as the scheduled cleanup job. It returns only configuration/connectivity booleans and never returns secret values. It checks LiveKit API connectivity, PayPal OAuth, PayPal webhook registration and the Vault-backed HTTPS checkout URL. Do not make the internal bearer token public.

## Production boundary

The database schema, Edge Functions (including both recording functions), story-cleanup scheduler and Render site are deployed. One authenticated host LIVE session successfully received a token, connected to LiveKit, published camera and microphone, and activated its room on 2026-12-29; broader viewer, co-host/Multi-Guest, reconnect and long-duration verification remains outstanding. LiveKit recording remains inactive until S3 storage credentials, adequate storage quota and an end-to-end Egress test are verified. PayPal payments, Play Store signing, push notifications and Livo AI also remain inactive until their real provider credentials, owner policies and external services are configured and verified. Do not represent a successful UI preview or frontend build as proof of these separate integrations.
