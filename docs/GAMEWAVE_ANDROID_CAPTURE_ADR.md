# GameWave Android Native Capture — Architecture Decision

**Status:** Accepted design; implementation pending Android integration and device verification.  
**Scope:** External gameplay capture for the existing TIKORA Mobile gaming LIVE mode. This does not create or modify MeetWave.

## Decision

Use Android MediaProjection with the official LiveKit Android SDK to publish the device display into the **same existing LiveKit room** as the creator's browser/WebView session.

The native publisher must use a distinct, short-lived participant identity (a second media session in the same room). LiveKit does not permit two simultaneous connections to publish under one participant identity. The native session must therefore carry the same authenticated TIKORA user ID in trusted token metadata and an explicit `mediaSource=android_screen` marker.

The TIKORA roster and guest-seat UI must collapse the native media session into its canonical account participant. It must not render a second person, consume a guest seat, or alter host/co-host/guest counts. The screen-share track must be associated with the canonical account's gameplay media, not treated as a second user.

## Native capture flow

1. The signed-in host/co-host/accepted guest explicitly taps Share gameplay in the Android app.
2. The web layer requests a short-lived publisher token from the existing `/v1/live/token` endpoint. The request includes the current room name, a fresh UUID connection ID, and `mediaSource=android_screen`. The endpoint must apply the same existing room membership and publisher authorization checks; clients cannot grant themselves this role.
3. The Capacitor plugin launches Android's `MediaProjectionManager.createScreenCaptureIntent()`. No capture begins before the user approves the OS dialog.
4. After approval, the plugin starts a foreground service declared with `foregroundServiceType="mediaProjection"` and the required Android foreground-service permissions/notification.
5. The plugin creates a LiveKit Android SDK room connection using the short-lived token, joins the existing room, and publishes a screen-share track using `LocalParticipant.setScreenShareEnabled(true, ScreenCaptureParams(permissionResultIntent))`.
6. The web layer receives explicit native state events and reflects the actual publishing state. Permission denial, token failure, room failure or publish failure must leave the existing web LIVE session intact.
7. On user stop, OS projection stop, room disconnect, app teardown or error, stop capture, unpublish the screen track, disconnect/release the native SDK session, stop the foreground service and clear UI state.

## Security and lifecycle

- Never place LiveKit API keys/secrets in Android or web client code. Only server-signed, short-lived participant tokens may be used.
- Native publisher tokens must be issued only after the existing authenticated LIVE membership and publisher checks pass.
- The token's media-source metadata is descriptive, not an authorization grant.
- Keep screen capture opt-in for every session. Do not silently restart capture after permission revocation or app restart.
- Show Android's ongoing capture notification while the foreground capture service is active.
- Do not request broad storage permissions for screen capture.
- Do not assume system/game audio capture is available. Treat video capture and playback-audio capture as separate capabilities and ship video-only first unless audio capture is independently permissioned and tested.
- A native screen session must never start another LiveKit room. It is an additional participant connection to the already active room.
- Do not change existing browser screen sharing, LIVE room lifecycle, MeetWave, messaging, or production secrets.

## Required integration work

- Add a dedicated Capacitor plugin for start/stop and native capture-state events.
- Add the official LiveKit Android SDK dependency to the generated Capacitor Android project.
- Extend the existing token endpoint with a validated media-source field while preserving all current authorization checks.
- Extend participant/session resolution so `mediaSource=android_screen` is attached to the canonical account and hidden from guest roster/seat counts.
- Make GameWave's Share/Stop control use the native adapter only on Android; keep the existing browser capture path on supported browsers.
- Keep the existing web room connected for camera, microphone, chat and guest media. The native session publishes only the screen-share track.

## Release gates

- Android build compiles from a freshly generated Capacitor project in CI.
- Permission grant, denial, cancellation and revocation are tested.
- Capture survives rotation and ordinary app backgrounding under the foreground service policy.
- User stop and OS stop both clear the UI and release the native participant/service.
- Host, co-host, accepted guest and viewer authorization cases are tested; viewers cannot obtain a publisher token.
- Two or more accounts confirm that the screen track appears once under the correct account, without a duplicate roster entry or guest-seat consumption.
- Test on physical Android hardware, including the target Samsung SM-A145P class of device, before declaring production readiness.
- Video-only capture is the initial acceptance target. Game/system audio remains NOT TESTED until separately implemented and verified.

## Current delivery classification

**NOT IMPLEMENTED / NOT TESTED.** This ADR records the safe implementation design. It is not evidence that Android native screen capture is already available. The current Android GameWave share action must continue to report the limitation until the plugin, token metadata, participant collapsing and device tests are complete.
