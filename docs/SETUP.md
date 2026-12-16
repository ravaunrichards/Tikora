# Tikora setup

## 1. Local front end

Requirements:
- Node.js 24 or later
- npm
- Git

Run:

\`\`\`bash
npm install
npm run dev
\`\`\`

Create a local \`.env.local\` from \`.env.example\` when connecting backend services.

## 2. Supabase

Tikora must use its own dedicated Supabase project. Do not connect this repository to a Supabase project used by Minglora or another application:

- Use the verified dedicated Supabase project named `Tikora` (project ref `wqakxkumflxptmhwktoz`) for this repository. Never point Tikora at the separate Minglora project or another application's database. Re-check the project name and ref before any remote migration or deployment.
- Keep the project reference in your deployment environment as `TIKORA_SUPABASE_PROJECT_REF`; never commit credentials or secret keys.
- Tikora application schema: `tikora`
- No Minglora tables, users, storage objects, functions, or migration history are copied into or modified by Tikora.
- Tikora uses its own `tikora-media` Storage bucket and its own Edge Functions.
- Tikora uses its own Supabase Auth instance; Tikora profile and application data live in `tikora`.

**Never run a database reset against a hosted project. Do not connect Tikora to a Supabase project that contains another application's production data.**

1. Install the Supabase CLI.
2. Link this repository to the existing project:

   ```bash
   supabase link --project-ref <TIKORA_SUPABASE_PROJECT_REF>
   ```

3. Review the migration state before applying anything:

   ```bash
   supabase migration list --remote
   ```

   Tikora's original local migrations have been re-versioned into a timestamped series beginning with `20261215000001_tikora_core.sql`. The first migration creates the dedicated `tikora` schema, grants its required database access, and adds `tikora` to PostgREST's exposed schemas while retaining `public`. Do not reintroduce the old `001_...` through `031_...` files into the active `supabase/migrations` directory.

4. Apply the timestamped Tikora migrations only after reviewing the pending list:

   ```bash
   supabase db push --yes --remote
   ```

   These migrations create Tikora's tables, functions, policies, indexes, and Realtime publication entries under `tikora`; Storage policies continue to target Supabase's `storage` schema. Existing Minglora data and objects are not copied, renamed, or deleted.

5. Copy `.env.example` to `.env.local` and set only the browser-safe project URL and publishable/anon key:

   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`

   The web client is configured to use `db.schema = 'tikora'`. Never place a service-role key, LiveKit API secret, or PayPal client secret in a `VITE_*` variable.

6. Configure the server-side LiveKit secrets in the linked project:

   - `LIVEKIT_URL`
   - `LIVEKIT_API_KEY`
   - `LIVEKIT_API_SECRET`

   The Supabase Edge Functions use the server-side service-role key only where required. Never expose it to the browser.

7. After the complete Tikora schema migration chain succeeds, deploy Tikora's own Edge Functions to the verified Tikora project. Never deploy them to the separate Minglora project:

   ```bash
   supabase functions deploy livekit-token --yes
   supabase functions deploy manage-live-participant --yes
   supabase functions deploy cleanup-expired-stories --yes
   supabase functions deploy delete-tikora-account --yes
   supabase functions deploy paypal-create-order --yes
   supabase functions deploy paypal-capture-order --yes
   supabase functions deploy paypal-webhook --yes
   ```

   Configure the additional secrets required by cleanup and PayPal using [PAYMENTS.md](PAYMENTS.md). Do not overwrite or rename `minglora-runtime-state` or `minglora-help-center`.

8. Verify the project after deployment:

   ```bash
   npm run typecheck
   npm run build
   npm run check:migrations
   npm run check:references
   ```

   Confirm that the Tikora client uses the `tikora` schema. Keep the separate Minglora project and all of its data, storage, migration history and Edge Functions untouched.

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

The app retains a local-only preview when no authenticated Supabase session is present. In a configured account, wallet balances and LIVE gifts use the server-side ledger after their required migrations are applied; creator-owned audio attachments require migration 026. The offline preview balance is separate and has no cash value. Real authentication, feed persistence, cross-user live chat, co-host invitations, Multi-Guest, LIVE publishing and battle scoring require the corresponding Supabase and LiveKit services to be configured and deployed.

The included `send_gift` SQL function is the server-side atomic gift ledger. Migration 021 adds PayPal-hosted wallet checkout, signed webhook verification, idempotent order capture and atomic coin credit; see [PAYMENTS.md](PAYMENTS.md) for merchant setup and activation.


## 6. Expired Stories cleanup

Deploy the scheduled cleanup function after applying migration 009:

```bash
supabase functions deploy cleanup-expired-stories
supabase secrets set STORIES_CLEANUP_SECRET=<long-random-secret> --yes
```

Configure a trusted scheduler to send an HTTP POST to the deployed function URL with `Authorization: Bearer <the-same-secret>` at least hourly. The function uses the server-side `SUPABASE_SERVICE_ROLE_KEY` to remove expired story objects and rows. Never place the cleanup secret or service-role key in browser code.


## 7. Multi-Guest LIVE

Migration 010 creates separate `live_guest_invitations` and `live_guest_participants` tables. Guests do not occupy Co-host seats or change the Duo/Trio/Squad/Team 2v2 host composition. The authenticated LIVE host manages the guest invitation toggle and capacity; invitees accept or decline from Notifications. Accepted guests receive their own LiveKit publishing authorization, can receive LIVE gifts, and can leave or be removed.

After `supabase db push`, deploy the updated token function:

```bash
supabase functions deploy livekit-token
```

The repository changes do not apply the migration or deploy the Edge Function to your Supabase project. Keep the LiveKit API key and secret server-side.


## 8. LIVE gifting and creator support ledger

Migration 011 defines the initial gift catalogue and adds combo windows, order, animation metadata and the atomic gift ledger. Migration 013 expands the selectable catalogue to the 1,687-entry reference snapshot. It records combo counts within a configured short window, publishes room gift events to Realtime, and calculates each room's top gifters from its actual gift ledger.

A successful `send_gift` call atomically debits the authenticated sender's coin wallet, records the gift, awards gifter XP, advances level-badge records, and creates a **gross gift-coin** entry for the recipient. Gross gift coins are not cash and are not withdrawable. Creator revenue share, coin-to-cash conversion, tax/compliance rules and payout settlement must be defined and configured before any cash value can be shown or paid.

The wallet is readable from the authenticated Supabase account. Coin top-ups remain disabled until PayPal server secrets, the verified webhook and approved active coin packages are configured. No packages are seeded because Tikora's coin-to-currency price policy has not been supplied. Do not add demo coins to signed-in accounts. Refund/chargeback handling, creator revenue share, cash conversion and payout settlement remain separate work.


## 9. Gifter Level Up Program

Migration 012 updates the 50 cumulative gift-coin thresholds from the supplied gifter progression reference and adds a protected enrollment record. The profile shows the current level, the amount spent, the remaining amount to the next level, and badges from Tikora's local 5 × 10 sprite sheet.

New accounts are enrolled by the database profile trigger. An account can opt out or opt back in from Profile → Gifter Level Up Program. Opting out preserves existing progress and badges while preventing future gifts from increasing the program's XP. The setting and progression are stored server-side; clients do not have direct write access to either table.

Apply migration 012 with `supabase db push` before this control is available. The four reward artwork tokens in the reference do not specify claim thresholds or redemption rules; the UI does not invent claimable benefits from that artwork.


### Original LIVE gift sound cues

The gift tray uses locally synthesized Web Audio cues for light gifts, premium gifts and combo bursts, with a saved sound on/off preference. These cues are generated in the browser and do not depend on third-party audio files or paid credits. Playback requires a browser that supports the Web Audio API and a user-initiated gift action.


### LIVE gift celebration layer

The LIVE stage listens to the room's Realtime gift-event stream. A newly received event launches a short, gift-specific stage celebration using its catalogue `animation_key`, while the recent-gift feed and top-gifter ranking remain visible. The stage animation is pointer-transparent and respects `prefers-reduced-motion`.


## 10. Expanded LIVE gift reference catalogue

Migration 013 imports 1,687 unique gift names and coin prices, grouped into the six source price bands, with image and detail-page URLs. The LIVE gift tray supports name/price search, price-band filters, favourites, quantity selection and incremental rendering.

Authenticated accounts load the database catalogue in 500-row pages. The UI initially renders 72 results and reveals more on request. Offline preview uses the same checked-in snapshot.

This is a dated third-party snapshot, not a live TikTok API. Artwork remains hosted by the source CDN; verify usage rights before commercial redistribution. Coin values are Tikora coin prices only, not USD values or creator payout entitlements.


## 11. Noticeboard, Guest Showdown and LIVE Show countdowns

Migration 014 creates three independent schedule records in `tikora.tikora_feature_countdowns`. Each record has its own `starts_at` and optional `ends_at` timestamps. The client reads the records and refreshes them through Supabase Realtime; countdowns tick locally once per second and render in each viewer's local timezone.

The migration deliberately leaves all start times empty. Set the approved event dates in the Supabase Dashboard (Table Editor → `tikora_feature_countdowns`) or through a trusted server-side admin workflow. Public/anonymous app clients have read-only access and cannot change platform event times. Leave `ends_at` empty while the event is still live; set it to mark the event as ended. To cancel a date, clear `starts_at` and `ends_at`.

Apply all migrations with `supabase db push`. No event date or duration is assumed by the frontend.


## 12. Daily rankings, League and Popular LIVE

Apply migration `20261215000020_daily_creator_rankings_popular_live.sql` after migrations 001–019 with `supabase db push`. It adds read-only RPCs for daily creator gift-coin standings, completed-day history (1–30 days), the current weekly League list and public Popular LIVE discovery. Daily ranking days and reset time use `America/Jamaica`; the countdown changes to the next local midnight.

Daily standings and League points use gift-coin value received by creators. This migration deliberately does not replace or bypass the existing atomic `send_gift` wallet transaction. Ranking history is recalculated from persisted gift events rather than relying on a client clock or synthetic sample data. Popular LIVE lists only public rooms and uses recent server-side viewer heartbeats.

The repository commit does not apply the migration to Supabase. Apply it to the Tikora Supabase project before configuring the app to show live results. The connected Supabase workspace must be checked to ensure it is the correct Tikora project, not another project.


The Rankings → League guide includes the supplied League D2–D5 fragment thresholds and division promotion paths A3→A1, B5→B1, C5→C1 and D5→D1. These are display references only; no account is assigned to a division until a server-backed placement policy and stored tier field are defined. The Daily tab highlights the live top three and retains the supplied ranking badge artwork for positions 1–3, 4–10 and 11–20.


## 13. Secure wallet top-ups

Migration 021 adds admin-configured wallet packages and a server-side PayPal checkout flow. Deploy and configure it only after reviewing [PAYMENTS.md](PAYMENTS.md). Packages are inactive by default; set approved coin quantities and prices before activating them. The app never stores card numbers, expiration dates or security codes, and does not provide saved-card vaulting.

The order/capture Edge Functions use Supabase authentication and a server-only service-role client. PayPal's signed `PAYMENT.CAPTURE.COMPLETED` webhook is verified before the same idempotent database function can credit a wallet. Client-side users cannot insert payment orders, update package prices or credit their own balances.

Run `supabase db push`, configure `PAYPAL_CLIENT_ID`, `PAYPAL_CLIENT_SECRET`, `PAYPAL_API_BASE`, `PAYPAL_WEBHOOK_ID` and `TIKORA_APP_URL` as Supabase Edge Function secrets, then deploy `paypal-create-order`, `paypal-capture-order` and `paypal-webhook`. Configure the PayPal webhook to send `PAYMENT.CAPTURE.COMPLETED` events to the deployed `paypal-webhook` URL. Test with a PayPal sandbox merchant and buyer before enabling live packages. See [PAYMENTS.md](PAYMENTS.md) for the exact sequence.


## Android application

Tikora's Android app wraps the existing React application with Capacitor 9; it does not fork or replace the web application. See [ANDROID_RELEASE.md](ANDROID_RELEASE.md) for Android Studio, permissions, APK build steps, workflow artifacts and release signing.

For a first local Android build, generate the platform with `npx cap add android`, sync the web app with `npx cap sync android`, then run `node scripts/prepare-android.mjs` and `cd android && ./gradlew assembleDebug`. The automated Android workflow performs those steps on an Android-enabled runner.


## 14. LIVE gifting controls

Migration 024 adds account-level gift receipt settings and host-controlled gifting pause/resume without creating a second gift catalogue, wallet or transaction ledger. In Settings and Privacy, an account can disable LIVE gift receipt completely or choose to accept gifts from everyone or only accounts that follow it. Each LIVE host can pause or resume gifts for the current room from the room controls. Both checks are enforced by the existing atomic `send_gift` RPC before coins are deducted; the existing catalogue, gift events, wallet transactions, combos, gifter progression and creator gift records remain in use.

New and existing accounts default to accepting gifts from everyone, and new rooms default to gifts enabled, preserving the prior behaviour until a user or host changes a control. These changes are included in the complete timestamped Tikora migration chain. After local CI verifies the full chain, apply it in order with `supabase db push --yes --remote`; do not apply individual migrations out of order or use the separate Minglora project. No new payment provider, card data or cash-payout functionality is introduced by these database changes.

## 9. Creator camera capture and post sound

The Create composer includes a device-camera capture hint, the existing photo/video picker and an audio attachment picker. Audio attachments support MP3, M4A, AAC, WAV, OGG and WebM up to 1.5 MB. Posts can carry text, image/video, audio, or both media types. Audio plays only when a viewer presses the player; it does not autoplay or alter the existing video-gift media type. Apply migration `20261215000026_post_audio_soundtracks.sql` before enabling this client on the Tikora Supabase project. See [CREATOR_MEDIA.md](CREATOR_MEDIA.md) for the audience RLS design and device/browser limitations.


## 15. Inbox controls and account reporting

Migration `20261215000029_inbox_reports.sql` adds private per-conversation preferences for muted messages, muted calls, pinning, chat-bubble style and alert tone, plus authenticated account reports with reason validation, a 2,000-character detail limit and a daily submission limit. It also publishes direct-message inserts to Supabase Realtime so the inbox can refresh and play the selected alert tone.

Apply migration 029 to the Tikora Supabase project with `supabase db push` before relying on cross-device preference sync or account reporting. The inbox keeps device-local preferences as a preview/fallback when no configured authenticated backend is available. Message muting suppresses direct-message notification rows while preserving message delivery. Migration 030 adds one-to-one audio/video call signaling, participant-only call records, muted-call enforcement before ringing, and a separate LiveKit room for each accepted call. Deploy the updated `livekit-token` Edge Function and configure the existing LiveKit server secrets before enabling calls. Community Gifts reuses the existing Gift Gallery rather than creating a second gift catalogue or wallet. Suggested creators reuse the existing creator discovery and Co-host suggestion flows.


## 16. One-to-one audio and video calls

Migration `20261215000030_direct_calls.sql` adds participant-scoped call records, authenticated start/answer/decline/end RPCs, realtime call-state updates and server-side enforcement of each recipient's per-conversation Mute calls preference. The Inbox provides audio and video call actions, incoming-call answer/decline, microphone and camera controls, cancellation and hang-up. Each call uses its own LiveKit room and the existing `livekit-token` Edge Function; it does not reuse public LIVE rooms or the gift/chat ledger.

Apply migration 030 only to the verified Tikora database. Deploy the updated `livekit-token` Edge Function and confirm `LIVEKIT_URL`, `LIVEKIT_API_KEY` and `LIVEKIT_API_SECRET` are configured as server-side secrets. Test audio/video permissions, two-account ringing/answer/decline, reconnects and call muting before production release. Browser/app push notifications are not included; incoming calls are surfaced while Tikora is running and subscribed to Realtime.

**Deployment safety:** the verified active Supabase project is `Tikora` (ref `wqakxkumflxptmhwktoz`). Its live inventory currently has no Tikora application schema, application tables, migration history, Storage buckets or deployed Tikora Edge Functions. The project identity is verified, but production rollout must wait until the complete migration chain passes CI and is applied to this exact project. Never reset the hosted database or deploy Tikora functions to the separate Minglora project.
