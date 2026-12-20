# Tikora Android application and release builds

Tikora uses Capacitor 9 to package the existing React application as an Android app. The Android app and website share the same Tikora frontend, Supabase integration, LiveKit client and payment code. This avoids maintaining a second implementation of social features.

## Requirements

- Node.js 24 or later
- Java 21
- Android SDK and Android Studio
- Android API 26 or later

## Generate and run the Android project

From the repository root:

```bash
npm install
npm run build
npx cap add android
npx cap sync android
node scripts/prepare-android.mjs
```

Open the generated project in Android Studio:

```bash
npx cap open android
```

Build an installable debug APK:

```bash
cd android
./gradlew assembleDebug
```

The APK is written to:

`android/app/build/outputs/apk/debug/app-debug.apk`

After the first Android platform is generated, the convenience scripts are available:

- `npm run android:sync` — rebuild the website and sync Capacitor.
- `npm run android:debug` — sync and compile the debug APK.

## Camera, microphone and media access

The Android manifest declares Internet, camera, microphone, audio-settings and Android 13+ notification permissions. Camera and microphone hardware are optional at install time so devices without those features can still install Tikora. Media selection uses the Android/WebView system picker rather than requesting broad storage access.

The existing LIVE camera/microphone publishing still requires a valid signed-in session, the Tikora Supabase migrations, configured LiveKit credentials and the deployed `livekit-token` function. Declaring Android permissions does not create or deploy those services.

## Website build

Vite produces both `dist/index.html` and `dist/Tikora.html`. Both entry points mount the same React application. The canonical requested entry is `Tikora.html`; it is not a duplicated app.

```bash
npm run build
```

## Automated APK and source delivery

The workflow `.github/workflows/android.yml` runs on pushes to `main`, pull requests and manual workflow dispatch. Every successful push to `main` builds the website, generates the Capacitor Android project, compiles the debug/release APKs and the release Android App Bundle (AAB), uploads a 90-day GitHub Actions artifact, and refreshes the stable GitHub prerelease tagged `android-latest`. The stable release keeps the latest APK/AAB download links current. Each workflow run sets Android `versionCode` from the monotonically increasing GitHub Actions run number and sets `versionName` to the package version plus that run number, so later signed builds can be installed as upgrades rather than rejected as older versions. Pull-request builds create test artifacts but do not overwrite the stable public release. The artifact contains:

- `Tikora.apk` — debug-signed and installable on Android for testing.
- `Tikora-release-unsigned.apk` — release variant when no signing keystore is configured.
- `Tikora-release.apk` — signed release APK when release signing secrets are configured.
- `Tikora-release-unsigned.aab` — unsigned Play Store bundle when no signing keystore is configured.
- `Tikora-release.aab` — signed Play Store bundle when release signing secrets are configured.
- `Tikora-Android-Source.zip` — generated Android Studio project and Tikora source.
- `dist/` — the built website, including `Tikora.html`.

The latest main-branch Android and website delivery run is [50562557157](https://github.com/ravaunrichards/Tikora/actions/runs/50562557157), completed successfully on 2026-12-20 UTC. Inspect that run's artifact to confirm the exact APK/AAB outputs and whether release signing secrets were present; a successful build alone does not establish Play Store readiness.

Download the latest build from the stable [Tikora Android latest release](https://github.com/ravaunrichards/Tikora/releases/tag/android-latest), or open the latest successful **Tikora Android and website delivery** run in the repository Actions tab and download its `Tikora-Android-and-Website` artifact.

## Production release signing

Do not commit a keystore or its passwords to GitHub. To produce a signed release APK, create and back up a private Android release keystore, then add these repository Actions secrets:

- `TIKORA_ANDROID_KEYSTORE_BASE64` — base64-encoded `.jks` keystore.
- `TIKORA_ANDROID_KEYSTORE_PASSWORD` — keystore password.
- `TIKORA_ANDROID_KEY_ALIAS` — signing key alias.
- `TIKORA_ANDROID_KEY_PASSWORD` — signing key password.

The Android workflow supplies these secrets to the release-signing configuration. Keep the same private keystore for every production update: Android only accepts an in-place APK update when the package ID and signing certificate match and the new versionCode is higher. Without these secrets, it deliberately produces an unsigned release variant and a debug-signed installable APK for testing; those debug builds are not a production update channel. Keep the keystore and its recovery copy secure; losing the signing key can prevent updates to an already-published application.

## Backend and payment boundary

The Android wrapper reuses Tikora's existing Supabase and LiveKit adapters and PayPal-hosted checkout. The connected Tikora Supabase project reports 82 migration records and the repository contains 82 migration files, but seven version/name pairs differ in each direction. Do not push migrations until reconciled. All 17 deployed Edge Functions currently report `ACTIVE`. Expired-story cleanup is scheduled every 15 minutes and its protected endpoint has passed a live HTTP test. The Render site is live with the correct public Supabase URL/key and demo mode disabled. LiveKit and PayPal provider readiness was not rechecked in this maintenance audit; verify credential connectivity and webhook registration through Admin Centre before relying on production LIVE or payment flows. Do not apply Tikora migrations to the unrelated Minglora Supabase project. PayPal top-up packages remain inactive until approved coin amounts, prices and currency are configured.

The Android workflow builds and packages the web app, APKs and Play Store AAB; it does not deploy database migrations or Edge Functions. Supabase migrations and all 17 Edge Functions are deployed separately; the migration history still requires reconciliation. LiveKit and PayPal remain inactive until real provider credentials are configured, and push-notification delivery still requires its production provider credentials.
