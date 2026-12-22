# Tikora Live Studio

## Working room setup

The main create menu exposes separate Text post, Photo post, Video post, Go LIVE and Creator Studio entries. Photo and video posts use the existing authenticated post composer and private `tikora-media` storage path. The Activity Center is directly available from navigation and the top-bar activity control. The home feed begins with the For You / Following feed selector while retaining the existing LIVE rail, Stories, event schedules and creator discovery sections.

The LIVE Studio setup modal supports Camera, Audio only and Mobile gaming formats; Public, Followers and Invite only audiences; Auto, Standard and High camera quality; comments availability; Co-Host invitations; and a replay preference.

Migration 028 persists `video_quality`, `comments_enabled` and `replay_enabled` on each `live_rooms` row. The host's selected camera quality is passed to the existing LiveKit publisher helper. Standard requests the LiveKit 720p capture preset; High requests 1080p; Auto leaves capture selection to the browser/device. Accepted Co-Hosts and Multi-Guest publishers use the room's selected camera quality as well. Microphone publishing requests the browser/OS built-in noise suppression, echo cancellation and automatic gain control by default. These are capture constraints, not a dedicated AI denoising model; actual availability and quality depend on the browser, operating system and microphone driver.

## Authoritative LIVE session lifecycle

The database row in `public.live_rooms` is the source of truth for whether a broadcast is discoverable. Starting a broadcast first creates a host-owned `scheduled` row. The LiveKit token endpoint permits only that authenticated host to obtain the initial publisher token for this initialization state; viewers, Co-Hosts and Multi-Guest participants cannot join it. Tikora then connects the host to LiveKit and initializes the selected camera/microphone or audio-only media. Only after those steps succeed does the client perform a guarded `scheduled → live` database update and publish the active room UI. Public LIVE discovery selects only `status = 'live'` and refreshes from Supabase Realtime, with polling as recovery. If initialization fails, Tikora disconnects any partial LiveKit session and marks the provisional row `ended`. This prevents the static directory from advertising a room before its host is actually connected and prevents different surfaces from treating an initializing room as a live broadcast.

## Comments enforcement

The selected comments preference is read from the room, so viewers do not rely on their own local preference. The client prevents sending when comments are disabled, and the migration replaces the chat insert policy so Supabase rejects messages unless the room is active, viewable by the sender and has `comments_enabled = true`.

## Outgoing camera effects and overlays

The Effects & filters and Stickers & GIFs tabs retain creator selections. When a publisher has an active camera and at least one selected effect, sticker or text overlay, Tikora composites the selected visual treatment into a canvas-captured video track and publishes that track as the outgoing LiveKit camera track. The local camera track is retained and restored when the effect pipeline stops or the camera is switched off. Text uses the chosen colour and Bold, Outline or Italic style; sticker catalogue icons are drawn onto the outgoing frame; the latest selected supported filter is applied to the video image.

This browser-side compositor applies to the local host, Co-Host or Multi-Guest camera publisher. It does not modify microphone audio or gameplay screen-share tracks. If canvas capture or publication is unavailable, Tikora reports the error and retains/restores the original camera track rather than claiming that the effect was applied. The Creator Studio catalogue's supported filter names are mapped in `src/lib/livekit.ts` to real-time color-filter treatments on the outgoing camera. Some labels that suggest particles, temporal flashes or geometric distortion are represented as filter approximations, not full animated particles, time-based flashes or frame warping. Any future or unmapped filter passes through unchanged. This is not a server-side Egress/transcoding pipeline.

## LIVE camera backgrounds

Creator Studio → Effects & filters includes three replacement backgrounds (Island sunset, Ocean dusk and Midnight studio) plus Original. The replacement backgrounds use a browser canvas chroma key on the outgoing LiveKit camera track. **An evenly lit green-screen backdrop is required.** This is not AI person segmentation, does not remove arbitrary real-world backgrounds, and can leave green edges if lighting or the backdrop is uneven. The feature applies only to camera video; it does not replace gameplay screen-share backgrounds or audio. Selecting Original disables the chroma key and restores the normal camera image in the compositor.

## Replay and recordings

The replay preference remains stored in `live_rooms.replay_enabled`. When enabled, Tikora starts a room-composite LiveKit Egress recording after the host successfully connects. Hosts can also start a recording manually from the LIVE room controls. Ending the LIVE asks Egress to stop before the room is closed. Until the provider setup is complete and `VITE_LIVEKIT_EGRESS_ENABLED=true`, the replay toggle does not start a recording; this activation gate defaults to off.

The authenticated `livekit-recording` Edge Function checks the caller's Supabase session, room ownership and active room status before starting or stopping Egress. It writes MP4 files to the dedicated private `tikora-replays` bucket under `live-recordings/<host-id>/<recording-id>.mp4`. The production project is currently on Supabase Free, whose global file-size cap is 50 MB; this is not sufficient for full-length broadcasts. Migration 042 and both recording Edge Functions are now deployed to production, but the frontend gate remains off. Upgrade to Pro or higher and raise the global and bucket limits together before enabling production recording. Recordings are private by default. Playback first checks the caller's existing `live_recordings` row-level security visibility and then issues a one-hour signed Storage URL. Raw S3 credentials and LiveKit API secrets remain server-side.

The `livekit-recording-webhook` Edge Function verifies the LiveKit webhook signature before marking a recording ready or failed. The room displays a visible RECORDING indicator for every participant while Egress is active; the state is persisted on `live_rooms` and synchronized through the existing realtime room-settings channel. The Creator Studio Replays tab reads the owner's recording rows and displays a native video player for ready recordings. Highlights and editable Clips are not included in this Egress recording slice; they still require separate processing and editing workflows.

Required Supabase Edge Function secrets are documented in [Production activation requirements](PRODUCTION_ACTIVATION.md). Supabase Storage's S3 protocol must be enabled and the generated S3 credentials configured. LiveKit Cloud Egress must be available for the project. A frontend build alone does not prove Egress, S3 upload or webhook delivery; verify all three with a real authorized LIVE session before enabling production-wide replay recording.

## Deployment

The verified Tikora Supabase project already records all 35 timestamped migrations in the canonical `public` schema. Do not create a second `tikora` schema, reset the hosted database, or replay the existing migration history. Keep the separate Minglora project untouched. Run `npm run check:live-studio`, the full CI workflow and the Android build after deployment.


## Automatic recovery for abandoned LIVE rooms

Tikora checks active room records every minute against the LiveKit provider. If a provider room has already disappeared, its database record is marked ended. If the room still exists but its host is no longer connected, Tikora gives the host a five-minute reconnect grace period, then deletes the LiveKit room (disconnecting remaining participants) and marks the room ended. A temporary LiveKit inventory or participant lookup failure never ends a room; the next scheduled pass retries. The scheduled Edge Function is protected by a random Vault-held bearer token whose SHA-256 verifier is service-role-only. The migration also initializes the host-seen timestamp for rooms already live when it is applied.
