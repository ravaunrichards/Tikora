# Tikora setup

## 1. Local front end

Requirements:
- Node.js 24 or later
- npm
- Git

Run:

\`\`\`bash
npm ci
npm run dev
\`\`\`

Create a local \`.env.local\` from \`.env.example\` when connecting backend services.

## 2. Supabase

1. Use the verified active Tikora Supabase project, ref `wqakxkumflxptmhwktoz`. Do not create a second project or reset the hosted database.
2. Install Supabase CLI v3.6.0. The link command is included in the verification steps below:
3. Verify the live migration history before making any change. With Supabase CLI v3, explicitly target the remote database:

   \`\`\`bash
   supabase link --project-ref wqakxkumflxptmhwktoz
   supabase migration list --remote
   supabase db push --remote --dry-run
   \`\`\`

   As of 2026-12-20, production and the repository each report 82 migration entries, but a version/name comparison found seven mismatches in each direction. Treat this as migration-history drift: stop before `supabase db push` or any repair and reconcile the exact SQL first. Never run `supabase db reset` against the hosted project. CI replays repository SQL only against a disposable local Supabase stack; that does not prove hosted migration-history parity. Migration 001 creates zero-balance wallets and does not issue starter coins. Migration 032 retires the legacy starter gift rows and restricts trigger-only/internal security-definer RPC permissions. Migrations 033–034 wrap `auth.uid()` in statement-scoped subqueries throughout public RLS policies to reduce per-row auth evaluation. Migration 035 removes overlapping permissive policies while preserving their separate read/write access rules and restores the boolean account-status helper needed by moderation RLS. Migration 007 adds persisted LIVE chat and Co-host format limits; migration 008 adds atomic Co-host capacity enforcement; migration 009 adds Stories tables, view tracking, audience checks and Storage policies; migration 010 adds the independent Multi-Guest invitation, guest roster and guest publishing permissions; migration 011 adds the LIVE gift ledger; migration 012 applies the exact 50-level gifter thresholds and program enrollment controls; migration 013 imports the expanded gift catalogue; migration 014 adds the shared Noticeboard, Guest Showdown and LIVE Show countdown schedules; migration 020 adds the Daily Ranking, completed-day Ranking History, weekly League query and public Popular LIVE discovery; migration 021 adds secure wallet top-up orders and PayPal credit reconciliation; migration 022 adds host-checked atomic LIVE goal replacement, a single-active-goal-per-room constraint and Realtime goal progress/lifecycle updates; migration 023 connects Viewer goals to deduplicated active-viewer heartbeats and Like goals to authenticated Like actions; migration 024 adds account-level gift receipt preferences and host-only room pause/resume, enforced before any wallet debit.

4. Configure these Edge Function secrets in the verified Supabase project. Enter values only in Supabase's Edge Function Secrets settings; never paste them into chat or browser environment variables:
   - LiveKit: `LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`
      - PayPal sandbox: `PAYPAL_SANDBOX_CLIENT_ID`, `PAYPAL_SANDBOX_CLIENT_SECRET`, `PAYPAL_SANDBOX_API_BASE`, `PAYPAL_SANDBOX_WEBHOOK_ID`
      - PayPal live: `PAYPAL_LIVE_CLIENT_ID`, `PAYPAL_LIVE_CLIENT_SECRET`, `PAYPAL_LIVE_API_BASE`, `PAYPAL_LIVE_WEBHOOK_ID`

   Supabase provides `SUPABASE_URL`, `SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY` to deployed Edge Functions. Never expose the service-role key or provider secrets in browser variables.

5. The connected project currently reports 17 Edge Functions as `ACTIVE`: `cleanup-expired-stories`, `cleanup-stale-live-rooms`, `delete-tikora-account`, `livekit-admin-control`, `livekit-recording`, `livekit-recording-webhook`, `livekit-token`, `manage-live-participant`, `paypal-capture-order`, `paypal-create-order`, `paypal-public-config`, `paypal-sandbox-wallet`, `paypal-webhook`, `paypal-webhook-sandbox`, `render-admin-control`, `tikora-provider-health` and `tikora-supabase-control`. The live deployment reports `verify_jwt=false` for `livekit-token` and `manage-live-participant`, while `supabase/config.toml` declares `true`; reconcile the intended authentication boundary before redeploying either function. See [MAINTENANCE_STATUS.md](MAINTENANCE_STATUS.md) for the full audit.

   Migration 010 is already recorded. The token and participant-management functions enforce the independent Multi-Guest roster and Co-host roster; do not treat them as a single guest-seat feature.

6. Put only the project URL and the public/anon key in local \`.env.local\`:
   - \`VITE_SUPABASE_URL\`
   - \`VITE_SUPABASE_ANON_KEY\`

Never use a Supabase service-role key or LiveKit API secret in a Vite \`VITE_*\` variable or browser bundle.

## 3. LiveKit

Create a LiveKit project and use its server URL, API key and API secret as the Supabase Edge Function secrets above. The browser obtains short-lived room tokens from the Edge Function; it must never mint them itself.

The current app includes the LiveKit room client and a protected token endpoint foundation. Production publishing requires the authenticated room-creation / participant-invitation / room-status API flow to be connected before the browser joins. Do not expose a room token to an unauthenticated client.

## 4. Checks

\`\`\`bash
npm run typecheck
npm run build
\`\`\`

The GitHub Actions workflow runs these checks on pushes and pull requests.

## 5. Current preview limitations

The app retains a local-only preview when no authenticated Supabase session is present. In a configured account, wallet balances and LIVE gifts use the server-side ledger against the current Supabase schema; the hosted migration history currently has seven version/name mismatches in each direction from the repository; creator-owned audio attachments are covered by migration 026, already recorded in the live project. The offline preview balance is separate and has no cash value. Real authentication, feed persistence, cross-user live chat, co-host invitations, Multi-Guest, LIVE publishing and battle scoring require the corresponding Supabase and LiveKit services to be configured and deployed.

The included `send_gift` SQL function is the server-side atomic gift ledger. Migration 021 adds PayPal-hosted wallet checkout, signed webhook verification, idempotent order capture and atomic coin credit; see [PAYMENTS.md](PAYMENTS.md) for merchant setup and activation.


## 6. Expired Stories cleanup

Migration 009 is already recorded. The `cleanup-expired-stories` function is deployed and scheduled by Supabase `pg_cron` every 15 minutes. Its generated bearer token and SHA-256 verifier are stored in Supabase Vault; no manual `STORIES_CLEANUP_SECRET` or external scheduler is required. A real database HTTP request returned HTTP 200, and an invalid token returned HTTP 401. The function uses the server-side `SUPABASE_SERVICE_ROLE_KEY` to remove expired story objects and rows. Never expose the Vault token or service-role key in browser code.


## 7. Multi-Guest LIVE

Migration 010 creates separate `live_guest_invitations` and `live_guest_participants` tables. Guests do not occupy Co-host seats or change the Duo/Trio/Squad/Team 2v2 host composition. The authenticated LIVE host manages the guest invitation toggle and capacity; invitees accept or decline from Notifications. Accepted guests receive their own LiveKit publishing authorization, can receive LIVE gifts, and can leave or be removed.

The `livekit-token` and `manage-live-participant` functions are deployed. Configure `LIVEKIT_URL`, `LIVEKIT_API_KEY` and `LIVEKIT_API_SECRET` in Supabase Edge Function Secrets, then test authenticated host, Co-host, Multi-Guest and viewer token issuance against a real LiveKit project. Redeploy only when their source changes. Keep the LiveKit API key and secret server-side.


## 8. LIVE gifting and creator support ledger

Migration 011 defines the initial gift catalogue and adds combo windows, order, animation metadata and the atomic gift ledger. Migration 013 expands the selectable catalogue to the 1,687-entry reference snapshot. It records combo counts within a configured short window, publishes room gift events to Realtime, and calculates each room's top gifters from its actual gift ledger.

A successful `send_gift` call atomically debits the authenticated sender's coin wallet, records the gift, awards gifter XP, advances level-badge records, and creates a **gross gift-coin** entry for the recipient. Gross gift coins are not cash and are not withdrawable. Creator revenue share, coin-to-cash conversion, tax/compliance rules and payout settlement must be defined and configured before any cash value can be shown or paid.

The wallet is readable from the authenticated Supabase account. The connected database currently has seven active USD top-up packages, eight recorded top-up orders, and custom purchases enabled from 100 to 100,000 coins. The protected provider-health endpoint was not invoked in this audit, so verify PayPal OAuth and capture-webhook readiness before relying on real checkout. Do not alter package prices or credit coins without an approved policy and verified PayPal capture. Do not add demo coins to signed-in accounts. Refund/chargeback handling, creator revenue share, cash conversion and payout settlement remain separate work.


## 9. Gifter Level Up Program

Migration 012 updates the 50 cumulative gift-coin thresholds from the supplied gifter progression reference and adds a protected enrollment record. The profile shows the current level, the amount spent, the remaining amount to the next level, and badges from Tikora's local 5 × 10 sprite sheet.

New accounts are enrolled by the database profile trigger. An account can opt out or opt back in from Profile → Gifter Level Up Program. Opting out preserves existing progress and badges while preventing future gifts from increasing the program's XP. The setting and progression are stored server-side; clients do not have direct write access to either table.

Migration 012 is already recorded; no separate migration push is required. The four reward artwork tokens in the reference do not specify claim thresholds or redemption rules; the UI does not invent claimable benefits from that artwork.


### Original LIVE gift sound cues

The gift tray uses locally synthesized Web Audio cues for light gifts, premium gifts and combo bursts, with a saved sound on/off preference. These cues are generated in the browser and do not depend on third-party audio files or paid credits. Playback requires a browser that supports the Web Audio API and a user-initiated gift action.


### LIVE gift celebration layer

The LIVE stage listens to the room's Realtime gift-event stream. A newly received event launches a short, gift-specific stage celebration using its catalogue `animation_key`, while the recent-gift feed and top-gifter ranking remain visible. The stage animation is pointer-transparent and respects `prefers-reduced-motion`.


## 10. Expanded LIVE gift reference catalogue

Migration 013 imports 1,687 unique gift names and coin prices, grouped into the six source price bands, with image and detail-page URLs. The LIVE gift tray supports name/price search, price-band filters, favourites, quantity selection and incremental rendering.

Authenticated accounts load the database catalogue in 500-row pages. The UI initially renders 72 results and reveals more on request. Offline preview uses the same checked-in snapshot.

This is a dated third-party snapshot, not a live TikTok API. Artwork remains hosted by the source CDN; verify usage rights before commercial redistribution. Coin values are Tikora coin prices only, not USD values or creator payout entitlements.


## 11. Noticeboard, Guest Showdown and LIVE Show countdowns

Migration 014 creates three independent schedule records in `public.tikora_feature_countdowns`. Each record has its own `starts_at` and optional `ends_at` timestamps. The client reads the records and refreshes them through Supabase Realtime; countdowns tick locally once per second and render in each viewer's local timezone.

The migration deliberately leaves all start times empty. Set the approved event dates in the Supabase Dashboard (Table Editor → `tikora_feature_countdowns`) or through a trusted server-side admin workflow. Public/anonymous app clients have read-only access and cannot change platform event times. Leave `ends_at` empty while the event is still live; set it to mark the event as ended. To cancel a date, clear `starts_at` and `ends_at`.

The live project reports 82 migration records, but seven applied version/name pairs differ from repository filenames and seven repository migrations are not present in the hosted history. Do not assume the schema is synchronized or push migrations until this drift is reconciled. No event date or duration is assumed by the frontend.


## 12. Daily rankings, League and Popular LIVE

Migration 020 appears in the current Supabase history; do not apply it separately. Reconcile the seven version/name mismatches before any hosted migration push. It adds read-only RPCs for daily creator gift-coin standings, completed-day history (1–30 days), the current weekly League list and public Popular LIVE discovery. Daily ranking days and reset time use `America/Jamaica`; the countdown changes to the next local midnight.

Daily standings and League points use gift-coin value received by creators. This migration deliberately does not replace or bypass the existing atomic `send_gift` wallet transaction. Ranking history is recalculated from persisted gift events rather than relying on a client clock or synthetic sample data. Popular LIVE lists only public rooms and uses recent server-side viewer heartbeats.

Migration 020 is already applied to the verified Tikora production project. CI replays migrations only against a disposable local Supabase stack; never reapply the hosted migration.


The Rankings → League guide includes the supplied League D2–D5 fragment thresholds and division promotion paths A3→A1, B5→B1, C5→C1 and D5→D1. These are display references only; no account is assigned to a division until a server-backed placement policy and stored tier field are defined. The Daily tab highlights the live top three and retains the supplied ranking badge artwork for positions 1–3, 4–10 and 11–20.


## 13. Secure wallet top-ups

Migration 021 adds admin-configured wallet packages and a server-side PayPal checkout flow. Deploy and configure it only after reviewing [PAYMENTS.md](PAYMENTS.md). New package rows are inactive by default. The connected production database currently contains seven active USD packages and custom coin purchases enabled from 100 to 100,000 coins; confirm PayPal sandbox/live readiness before relying on checkout. The app never stores card numbers, expiration dates or security codes, and does not provide saved-card vaulting.

The order/capture Edge Functions use Supabase authentication and a server-only service-role client. PayPal's signed `PAYMENT.CAPTURE.COMPLETED` webhook is verified before the same idempotent database function can credit a wallet. Client-side users cannot insert payment orders, update package prices or credit their own balances.

The connected project reports 82 migration records, but seven version/name pairs differ in each direction from the repository; do not reapply or push migrations until reconciled. Configure the environment-specific `PAYPAL_SANDBOX_*` and `PAYPAL_LIVE_*` credentials and webhook IDs as Supabase Edge Function secrets. The public checkout return URL is stored in Vault as `tikora_app_url`; no `TIKORA_APP_URL` Edge Function secret is needed. The three PayPal Edge Functions are already deployed; register the webhook URL and verify the signed events before enabling any live packages. Configure the PayPal webhook to send `PAYMENT.CAPTURE.COMPLETED` events to the deployed `paypal-webhook` URL. Test with a PayPal sandbox merchant and buyer before enabling live packages. See [PAYMENTS.md](PAYMENTS.md) for the exact sequence.


## Android application

Tikora's Android app wraps the existing React application with Capacitor 9; it does not fork or replace the web application. See [ANDROID_RELEASE.md](ANDROID_RELEASE.md) for Android Studio, permissions, APK build steps, workflow artifacts and release signing.

For a first local Android build, generate the platform with `npx cap add android`, sync the web app with `npx cap sync android`, then run `node scripts/prepare-android.mjs` and `cd android && ./gradlew assembleDebug`. The automated Android workflow performs those steps on an Android-enabled runner.


## 14. LIVE gifting controls

Migration 024 adds account-level gift receipt settings and host-controlled gifting pause/resume without creating a second gift catalogue, wallet or transaction ledger. In Settings and Privacy, an account can disable LIVE gift receipt completely or choose to accept gifts from everyone or only accounts that follow it. Each LIVE host can pause or resume gifts for the current room from the room controls. Both checks are enforced by the existing atomic `send_gift` RPC before coins are deducted; the existing catalogue, gift events, wallet transactions, combos, gifter progression and creator gift records remain in use.

New and existing accounts default to accepting gifts from everyone, and new rooms default to gifts enabled, preserving the prior behaviour until a user or host changes a control. Migrations 024 and 026 are already recorded in the live Tikora project; no separate migration push is required. Keep the separate Minglora project untouched. No new payment provider, card data or cash-payout functionality is introduced by these database changes.

## 9. Creator camera capture and post sound

The Create composer includes a device-camera capture hint, the existing photo/video picker and an audio attachment picker. Audio attachments support MP3, M4A, AAC, WAV, OGG and WebM up to 1.5 MB. Posts can carry text, image/video, audio, or both media types. Audio plays only when a viewer presses the player; it does not autoplay or alter the existing video-gift media type. Migration 026 is already recorded in the live Tikora project; no separate migration push is required before enabling this client. See [CREATOR_MEDIA.md](CREATOR_MEDIA.md) for the audience RLS design and device/browser limitations.


## 15. Inbox controls and account reporting

Migration `029_inbox_reports.sql` adds private per-conversation preferences for muted messages, muted calls, pinning, chat-bubble style and alert tone, plus authenticated account reports with reason validation, a 2,000-character detail limit and a daily submission limit. It also publishes direct-message inserts to Supabase Realtime so the inbox can refresh and play the selected alert tone.

Migration 029 is already recorded in the live Tikora project; configure and verify the relevant server-side secrets before relying on live calls; all 17 repository Edge Functions currently report `ACTIVE`. The inbox keeps device-local preferences as a preview/fallback when no configured authenticated backend is available. Message muting suppresses direct-message notification rows while preserving message delivery. Migration 030 adds one-to-one audio/video call signaling, participant-only call records, muted-call enforcement before ringing, and a separate LiveKit room for each accepted call. `livekit-token` is deployed; configure and verify the existing LiveKit server secrets before enabling calls. Community Gifts reuses the existing Gift Gallery rather than creating a second gift catalogue or wallet. Suggested creators reuse the existing creator discovery and Co-host suggestion flows.


## 16. One-to-one audio and video calls

Migration `030_direct_calls.sql` adds participant-scoped call records, authenticated start/answer/decline/end RPCs, realtime call-state updates and server-side enforcement of each recipient's per-conversation Mute calls preference. The Inbox provides audio and video call actions, incoming-call answer/decline, microphone and camera controls, cancellation and hang-up. Each call uses its own LiveKit room and the existing `livekit-token` Edge Function; it does not reuse public LIVE rooms or the gift/chat ledger.

Migration 030 is already recorded in the verified Tikora database. Confirm `LIVEKIT_URL`, `LIVEKIT_API_KEY` and `LIVEKIT_API_SECRET` are configured as server-side secrets; `livekit-token` is already deployed. Test audio/video permissions, two-account ringing/answer/decline, reconnects and call muting before production release. Browser/app push notifications are not included; incoming calls are surfaced while Tikora is running and subscribed to Realtime.

**Current connected-project audit (2026-12-20):** the Tikora Supabase project is `ACTIVE_HEALTHY`. Supabase reports 82 migration records; the repository contains 82 migration files, but seven version/name pairs differ in each direction. The live `public` schema has 75 tables and all 75 have RLS enabled. All 17 deployed Edge Functions report `ACTIVE`. The live deployment has `verify_jwt=false` for `livekit-token` and `manage-live-participant`, contrary to the repository's `supabase/config.toml`; reconcile this before redeploying. Supabase advisors currently report six anonymous-executable and 70 authenticated-executable SECURITY DEFINER functions, disabled leaked-password protection, 12 RLS-enabled tables without policies, one extension in `public`, and 77 unused-index notices. These findings require review; do not change grants or drop indexes without checking intended access and workload.


## 17. Required production provider configuration

Configure these as **Supabase Edge Function secrets**, never as browser environment variables:

- LiveKit: `LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET` (required by `livekit-token` and `manage-live-participant`).
- PayPal sandbox: `PAYPAL_SANDBOX_CLIENT_ID`, `PAYPAL_SANDBOX_CLIENT_SECRET`, `PAYPAL_SANDBOX_API_BASE=https://api-m.sandbox.paypal.com`, `PAYPAL_SANDBOX_WEBHOOK_ID`.
- PayPal live: `PAYPAL_LIVE_CLIENT_ID`, `PAYPAL_LIVE_CLIENT_SECRET`, `PAYPAL_LIVE_API_BASE=https://api-m.paypal.com`, `PAYPAL_LIVE_WEBHOOK_ID`.
- Story cleanup: no manually managed Edge Function secret is required; the token and schedule are stored in Vault and pg_cron.

Supabase injects `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` into Edge Functions. Never copy the service-role key into client code or a `VITE_*` variable.

All 17 repository Edge Functions currently report `ACTIVE`. After changing function source, redeploy the relevant function; these commands preserve the required JWT-verification settings:

```bash
supabase functions deploy livekit-token
supabase functions deploy manage-live-participant
supabase functions deploy paypal-create-order
supabase functions deploy paypal-capture-order
supabase functions deploy paypal-webhook --no-verify-jwt
supabase functions deploy cleanup-expired-stories --no-verify-jwt
supabase functions deploy delete-tikora-account
supabase functions deploy tikora-provider-health --no-verify-jwt
```

The PayPal webhook, story-cleanup and provider-health endpoints perform their own request verification and therefore are deployed without platform JWT verification. Keep their signature/secret checks enabled. Configure the PayPal webhook URL in the PayPal developer dashboard; the trusted story-cleanup scheduler is already active. Seven USD packages are currently active and custom purchases are enabled from 100 to 100,000 coins. Verify the PayPal merchant credentials, OAuth connection and registered capture webhook before treating checkout as production-ready; do not change package prices without approval. No real provider credentials are stored in this repository.
