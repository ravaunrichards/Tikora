# TIKORA iPhone

Native iOS domain foundation using Swift Package Manager and Swift 5.9 / iOS 17.

## Validate the shared core

```sh
swift build
```

This package currently supplies shared navigation identifiers. It is not yet a signed, installable iOS app: an Xcode application target, app entitlements, signing team, privacy usage descriptions, secure authentication storage, push configuration and App Store assets are still required. Add camera, microphone, photo-library and tracking permissions only when the corresponding feature is implemented and explained to users.
