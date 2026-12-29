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

The Android client now includes a Capacitor FCM registration plugin and a native Firebase Messaging service that displays incoming voice/video call notifications with a ringtone channel and a 45-second expiry. The Android build preparation script copies the native plugin, registers the Firebase Messaging service, adds the Firebase Messaging SDK and applies Google Services when the owner-supplied app configuration is present.

To activate Android closed-app delivery:

1. Create or select the Firebase project for the TIKORA Android application. Register the Android application ID `com.tikora.app` (from `capacitor.config.ts`).
2. Add the Firebase `google-services.json` file as the GitHub Actions secret `TIKORA_FIREBASE_GOOGLE_SERVICES_JSON_BASE64` (base64-encode the file). The Android build workflow injects it into the generated app project; it is not committed to source.
3. Add the Firebase service-account JSON as the Supabase Edge Function secret `FCM_SERVICE_ACCOUNT_JSON`. The service account must have permission to send Firebase Cloud Messaging messages for that project.
4. Keep the Firebase service-account private key out of GitHub source, Render frontend variables, and the Android app. Only the public Firebase Android app configuration belongs in the Android build.
5. Install the newly built Android APK, sign in, allow Android notifications, and select **Enable background call alerts**. The app registers its FCM token against the signed-in TIKORA account.
6. Verify delivery with two real Android devices, including the recipient app fully closed and the screen locked.

If either Firebase configuration is missing, the Android client cannot register a working FCM token or the server cannot send it. The call UI and foreground LiveKit calling remain available, but closed-app native incoming-call delivery is not active until both configuration steps are completed.

## Behavioural limits

- Browser push can wake the service worker when the browser UI is closed, subject to browser/OS notification permissions, battery policy and push-provider delivery.
- A browser notification opens TIKORA; the user then answers on the incoming-call screen. Web Push does not grant microphone/camera permissions or automatically answer calls.
- Android native full-screen incoming-call UI, lock-screen presentation, ringtone channel configuration and notification actions require the native FCM/Android implementation and device testing.
- A user who signs out locally has the browser subscription revoked before the local session is cleared. Push delivery is not available to signed-out accounts.
