# GameWave Platform Capability and Preferences Audit

**Audit scope:** Current GameWave implementation and existing TIKORA preference/storage patterns on `feat/gamewave-premium-live-gaming-foundation`.  
**Classification:** Repository/source audit only. It does not replace browser, Android-device, or multi-account runtime verification.

## Platform capability matrix

| Platform / source | Current path | Supported capability in this branch | Limitations / verification |
|---|---|---|---|
| Android native TIKORA app, Android 10+ | Capacitor `GameWaveCapture` plugin, Android MediaProjection, LiveKit Android SDK 2.32.0 | User-consented screen-video publishing into the existing LIVE room through a separate, server-authorized companion connection. | Video-only. Mic/camera/chat remain on the existing web session. No game/system audio capture. CI build and physical-device permission/stop/reconnect tests are pending. |
| Android WebView without the native plugin | Browser `getDisplayMedia` fallback | Only if the WebView exposes the required browser capture API. | Do not assume Android WebView supports desktop-style screen capture. The supported Android app path is the native plugin. |
| Desktop browser | Existing LiveKit browser publisher using `getDisplayMedia` | Screen capture; browser may offer system-audio capture where supported by that browser and operating system. | Permission denial, source selection, audio availability and track-ended behavior still require browser runtime tests. |
| iOS Safari / WKWebView | No GameWave iOS native capture adapter in this branch; browser API fallback is capability-checked. | No native iOS screen-capture guarantee is made. | iOS native capture is NOT IMPLEMENTED. Do not show it as supported unless the browser exposes the API and a real test passes. |
| External console / smart TV / HDMI source | No direct console capture integration in this branch. | None. | Requires a separately designed capture-card/ingest integration; not part of current GameWave delivery. |
| Game controllers | Browser Gamepad API detection and connected/disconnected monitoring. | Reports connected controller identity and available button/axis counts. | It does not inject input into third-party games, map arbitrary controls, or make a game playable. First-party game input belongs to Phase 4. |
| Native Android game/system audio | No native audio capture path. | None. | Explicitly NOT IMPLEMENTED. The Android companion token is restricted to screen-share video; the existing LIVE microphone remains a separate publisher. |

## Preference and persistence audit

### Existing TIKORA patterns

- `public.account_preferences` already exists (migration 046) with owner-scoped RLS policies. Authenticated users can read/create/update only their own row.
- The existing account preference model covers privacy, activity visibility, personalization, push notifications and direct-message policy.
- Migration 072 extends that same table for home wallpaper, theme and home layout preferences.
- LIVE room-level preferences already live on `public.live_rooms` (migration 028), including video quality, comments and replay settings.
- GameWave currently uses `useSavedState` from `src/lib/storage.ts`, which stores values in browser/device `localStorage` and deliberately degrades gracefully if storage is unavailable.

### GameWave preference classification

| Setting | Current storage | Recommended scope | Reason |
|---|---|---|---|
| Dock position (bottom/left/right) | Local `localStorage` | Device-local | Physical screen size, orientation and personal reach preference vary by device. |
| Preferred stage-layout label | Local `localStorage` | Device-local until real compositor layouts exist | The current layout selection is a saved preference, not proof that each named composition is implemented. |
| Controller monitoring on/off | Local `localStorage` | Device-local | Depends on whether a controller is attached to the current device. |
| Temporary MediaProjection permission | Android OS permission grant | OS/session only | Never persist an OS permission grant as an account preference; ask the OS again when required. |
| Active screen-share state / LiveKit token | Runtime only | Session only | Must not be persisted; tokens are short-lived and capture must be explicitly started each session. |

**Decision:** Do not create a new GameWave preferences table or migration for the current local-only settings. They are device-specific and already use the existing local storage helper. If a future requirement explicitly calls for account-synced GameWave preferences, extend the existing `account_preferences` row with validated columns and owner-scoped RLS rather than creating a parallel preferences table. Room-specific choices should be added to `live_rooms` only when they materially define that room's broadcast behavior.

## Security and migration findings

- The Android companion connection obtains its LiveKit token through the existing authenticated `livekit-token` Edge Function.
- The server supplies canonical `userId`, unique `connectionId`, and `mediaSource` metadata. The client cannot supply its own role or canonical account ID.
- Android tokens require an existing publisher-authorized LIVE role and are restricted to `screen_share`; data publishing and subscribing are disabled.
- The companion session does not write a second `live_participants` or `live_guest_participants` row. Those existing Supabase records remain the canonical roster and guest-seat source.
- No database migration is required for the native capture adapter or the current device-local preferences. No hosted migration history, production secret or existing preference row is changed by this work.

## Audit outcome

**Phase 0 audit items completed:** current platform paths and unsupported capabilities are explicit; existing local/account/room preference boundaries are identified; the existing account-preference RLS pattern is documented; no new table or migration is justified for the present GameWave controls.

**Not a release approval:** Android CI, browser behavior, physical-device capture, permission revocation, OS stop, room disconnect, multi-account roster collapse, and production readiness remain separate test gates.


## Current stage-composition behavior

- In Mobile gaming mode, the stage resolves gameplay screen-share and the same account's camera independently. The gameplay track is the main stage video; when the selected GameWave preset permits it and the camera is active, the camera appears as a picture-in-picture overlay.
- The host's local preview resolves a native Android companion screen-share connection while retaining the camera from the existing web LIVE session.
- Device-local GameWave presets now map to local stage presentation: Immersive → Full Screen, Picture-in-picture → Fluid Panel, Broadcast → Spotlight, Multiplayer → Fixed Grid, and Custom → the current room layout.
- These presets alter the local stage presentation only; they do not write a new room layout, change other viewers' preferences, or alter server-authoritative guest-seat capacity. Guest-seat limits remain tied to the existing room layout settings. The existing Stage layout control switches to Custom and continues to use TIKORA's supported room guest-layout controls.
- PIP remains conditional on an active camera track and gameplay screen-share track. It is not a server-side composited video feed.
