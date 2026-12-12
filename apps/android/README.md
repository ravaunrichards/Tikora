# TIKORA Android

Native Android application foundation using Kotlin and Gradle.

## Build

Requires JDK 17 and Android SDK platform 36.

```sh
gradle :app:assembleDebug
```

Open this directory in Android Studio for SDK setup and device/emulator execution. The starter activity is deliberately offline and does not pretend to authenticate or load live data. Add Supabase Auth, secure token storage, camera/media capture, push notifications and LiveKit only through reviewed platform integrations. Keep privileged keys on trusted servers.
