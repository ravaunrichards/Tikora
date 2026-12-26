# Tikora LIVE broadcast formats

Tikora keeps one LIVE room and LiveKit publishing path, with three explicit creator formats:

| Studio option | Published media | Notes |
| --- | --- | --- |
| Video + Audio | Camera video and microphone audio | Standard camera LIVE. Camera can be toggled while publishing. |
| Audio only | Microphone audio | No camera or screen capture is started. The room stage uses the audio-first presentation. |
| Game livestream | Microphone audio, plus a screen/game video track after the creator taps **Share gameplay** | Screen capture is a separate user gesture. Tikora requests system audio where the browser and selected screen source allow it. |

## Gameplay sharing

The screen-share permission flow is intentionally not started while a room is still being created or connected. Browsers require screen capture to be initiated from a fresh user action, so creators first enter the game LIVE and then tap **Share gameplay**. The same control is available to authorized hosts, co-hosts and Multi-Guest publishers. Viewers remain subscribe-only.

Creators can stop screen sharing from the room controls. If the browser or embedded app does not expose the Screen Capture API, Tikora displays a supported-browser/HTTPS message instead of silently opening a non-working game stream. Browser and device support for shared system audio varies; the creator microphone remains a separate audio track.

## Existing LIVE features retained

Co-Host invitations are separate from starting a match. The owner can fill up to four total host positions (including pending requests) while the LIVE is running; the stage automatically lays out two, three or four accepted hosts. Two- and three-host matches default to Individual; four hosts can choose Individual or Team 2v2. Starting a match locks the Co-Host roster until it ends. Multi-Guest participation remains a separate role and guest seats do not consume Co-Host capacity.

## Production and deployment requirements

The Tikora migrations 001–028 are committed in this repository, but must be applied to the dedicated Tikora Supabase project in order before production use. Do not apply them to an unrelated Supabase project. Configure the Supabase URL/anon key and server-side LiveKit URL/API key/API secret before deploying `livekit-token` and `manage-live-participant`.

LIVE Studio room preferences are persisted by migration 028: camera quality is applied to each authorized camera publisher, comments are enforced by the database, and replay preference is saved without falsely starting an Egress recording.

Screen sharing currently uses the browser Screen Capture API (`getDisplayMedia`). The native Android Capacitor build does not yet contain an Android MediaProjection-to-LiveKit publishing bridge. When the API is unavailable, Tikora now reports that limitation explicitly instead of suggesting that changing to HTTPS will enable capture. Native Android gameplay streaming remains blocked until a dedicated MediaProjection capture and LiveKit publishing bridge is implemented and verified on physical devices. The existing browser-based gameplay path remains available on supported browsers. LiveKit recording/egress, replay storage, clipping and highlight generation still require separate provider and storage configuration.


## Independent Co-Host publishers

Co-Host uses one LiveKit room as the shared transport and audience subscription point, but each accepted host has a distinct authenticated participant identity and independent published media tracks. The host roster is not represented by Multi-Guest seats. Tikora subscribes to each remote host video track by participant identity and mounts remote audio tracks separately. Duo, Trio, Squad and Team 2v2 are presentation/team compositions over those independent publishers; changing the Co-Host layout does not change Multi-Guest seat settings.

LiveKit SDK reconnection events are reflected in the stage UI. When a connection is restored, Tikora refreshes the participant roster from Supabase and LiveKit resubscribes to available tracks. A physical multi-device camera/microphone acceptance test is still required before describing every device/network combination as verified.
