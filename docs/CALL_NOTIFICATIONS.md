# TIKORA direct-call notifications

## Implemented browser delivery

The direct-call center now distinguishes local LiveKit connection from the remote participant joining. It plays the configured voice/video ringtone for both caller and recipient while the call remains unanswered, loops approved ringtone assets, and uses an in-app tone when no approved ringtone is configured.

Browser background delivery uses the root-scope `/tikora-call-sw.js` service worker and the authenticated `call-push` Edge Function. The Edge Function only dispatches a notification for a real `tikora_calls` row that is still `ringing`, and only when invoked by that row's caller. Web Push endpoints are stored in `tikora_call_push_subscriptions`, which is inaccessible to ordinary client roles.

## Required Web Push configuration

1. Generate a VAPID key pair in a trusted environment (for example, `npx --yes web-push generate-vapid-keys`).
2. In Supabase Project Settings → Edge Functions → Secrets, set:
   - `VAPID_PUBLIC_KEY`
   - `VAPID_PRIVATE_KEY`
   - `VAPID_SUBJECT` (a real `mailto:` contact or HTTPS origin)
3. Set `VITE_TIKORA_VAPID_PUBLIC_KEY` to the matching public key in the TIKORA frontend Render service build environment and the GitHub Actions repository variable used by website and Android builds.
4. Deploy migration 245 and the `call-push` Edge Function.
5. Sign in on each browser/device, select **Enable background call alerts**, and allow notifications. The browser must support Push API and Service Workers, and the site must be served over HTTPS.

Never place `VAPID_PRIVATE_KEY` in a Vite variable or browser bundle.

## Android native-app delivery

The current repository has an Android call-audio routing plugin, but does not include a Firebase Messaging registration/notification plugin or a committed Firebase Android app configuration. A Capacitor Android app that is fully closed requires native FCM registration and a Firebase project configuration; Web Push inside a WebView is not a substitute.

Native Android background calling therefore remains blocked until the owner supplies/configures the Firebase Android app (`google-services.json`) and server-side Firebase service-account credentials. Once available, the Android client must register FCM tokens to the same authenticated device registry and the server must send high-priority call notifications with a short TTL. Do not commit the Firebase service-account JSON or private key.

## Behavioural limits

- Browser push can wake the service worker when the browser UI is closed, subject to browser/OS notification permissions, battery policy and push-provider delivery.
- A browser notification opens TIKORA; the user then answers on the incoming-call screen. Web Push does not grant microphone/camera permissions or automatically answer calls.
- Android native full-screen incoming-call UI, lock-screen presentation, ringtone channel configuration and notification actions require the native FCM/Android implementation and device testing.
- A user who signs out locally has the browser subscription revoked before the local session is cleared. Push delivery is not available to signed-out accounts.
