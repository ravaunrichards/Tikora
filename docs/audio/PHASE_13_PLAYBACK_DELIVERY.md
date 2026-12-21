# TIKORA Phase 13 — Audio playback and delivery

## Implemented playback path

All preferred sound effects use the shared playPreferredAudio(category) adapter in src/lib/audio-assets.ts:

1. Resolve the signed-in user.
2. Read the user's category preference (20-second in-memory cache).
3. Require the preference to be enabled and have an asset selected.
4. Fetch catalogue metadata and confirm the asset is available and assigned to the requested category.
5. Check browser codec support for the returned MIME type.
6. Request a short-lived signed preview URL from audio-asset-access.
7. Play through one shared HTMLAudioElement.

A new cue replaces the previous cue. A sequence token prevents slower earlier network requests from starting after a newer cue or an explicit stop. stopPreferredAudio() pauses, resets and releases the current source. Playback failures return false and never fail the parent product action.

## Event callsites wired

- Incoming audio calls → ringtones.
- Incoming video calls → video_call_ringtones.
- Direct-message alerts → messages (existing alert-tone Off/mute checks remain in force).
- Realtime inserted user notifications → notifications (respects the existing push-notifications preference).
- Virtual gifts → virtual_gifts; the existing local gift cue remains a fallback.
- Comment reactions → voice_reactions.
- In-app toast/interface feedback → interface_feedback.

CallCenter already stops the ringing cue when the incoming call is no longer ringing. LiveKit call/room audio continues to use its own remote media elements and published microphone tracks; this preferred-effects player does not connect to, publish, mix, or modify LiveKit tracks.

## Format and platform behavior

The browser's HTMLMediaElement.canPlayType() is checked for MP3, OGG, WAV, FLAC and MP4/M4A MIME types before attempting playback. Codec support varies by browser, operating system and installed media stack; an unsupported or unknown format fails softly rather than being assumed playable. Signed URLs are short-lived; the browser's native media cache is used and no permanent public URL or storage path is created.

Playback is subject to browser autoplay policy. A user gesture may be required, and the browser may reject playback after asynchronous network work. A web page cannot guarantee incoming sound when suspended, closed, force-stopped, offline, or when the OS restricts background execution. This implementation does not claim background push-notification ringtone delivery. That requires platform push notification payloads/native notification channels and OS-level configuration.

## Verification

The static contract test tests/audio-playback-contract.test.mjs checks the single-player/interrupt contract, preference and metadata gates, codec capability checks, event callsites and LiveKit separation.

Actual recording playback on physical Android/iOS devices and desktop browsers remains pending until an acquired, licence-approved and technically verified recording is available in the deployed test environment. Test interruptions, app suspension/resume, call answer/dismiss, repeat playback, codec rejection, network failure and mute/disabled preferences there. No real-device playback pass is claimed by this source change.
