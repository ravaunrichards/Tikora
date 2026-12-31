# TIKORA + LenseWave Integration

## Product boundary

LenseWave remains an independently maintained product in the ravaunrichards/LenseWave repository. TIKORA consumes the same source through the modules/LenseWave Git submodule. The module is not copied into a second implementation.

The existing TIKORA Vision feature remains separate: TIKORA Vision is the camera/sensor monitoring workspace; LenseWave is the creator camera, photography and video studio.

## Current integration

- The TIKORA feat/lensewave-integration branch pins the LenseWave repository as modules/LenseWave.
- The root prebuild initializes the module with the other product submodules.
- LenseWave is registered as a full-page immersive route and appears in the Creator & Business navigation category.
- The route requires an authenticated TIKORA session.
- TIKORA passes the canonical display name, username and avatar to the shared LenseWave component.
- The embedded component receives an onClose callback and returns to TIKORA Home.
- The browser camera is not requested until the user presses Start camera.
- The current web camera processes preview/capture locally. The present LenseWave browser implementation does not upload camera frames or call an AI provider.

## Integration requirements not yet complete

- Add server-authoritative Admin Centre controls for module availability, premium entitlements, original effect-pack approvals and AI-provider quotas.
- Add native Android CameraX and iOS AVFoundation adapters and test TIKORA Capacitor camera permissions.
- Add a supported camera-track adapter for TIKORA Live and MeetWave, with host permissions, effects-off fallback and regression tests. Do not replace or alter the existing LiveKit camera path until the adapter passes those tests.
- Add persistent private media storage, upload authorization and deletion/retention controls only after the privacy and storage design is approved.
- Add licensed AI provider adapters server-side. No provider keys belong in the browser or mobile bundle.
- Verify global sign-out, profile updates, navigation/back behaviour and real Android browser/WebView camera permissions on physical devices.

## Build and test

The TIKORA GitHub Actions checkout uses submodules and recursive submodule initialization. The lensewave-integration.test.mjs tests verify the submodule pin, route/session registration, canonical profile handoff and composited camera recording contract.

A passing web build does not prove physical-device camera support, Admin Centre enforcement or LiveKit integration.
