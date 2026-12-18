# Tikora Live Studio

## Working room setup

The LIVE Studio setup modal supports Camera, Audio only and Mobile gaming formats; Public, Followers and Invite only audiences; Auto, Standard and High camera quality; comments availability; Co-Host invitations; and a replay preference.

Migration 028 persists `video_quality`, `comments_enabled` and `replay_enabled` on each `live_rooms` row. The host's selected camera quality is passed to the existing LiveKit publisher helper. Standard requests the LiveKit 720p capture preset; High requests 1080p; Auto leaves capture selection to the browser/device. Accepted Co-Hosts and Multi-Guest publishers use the room's selected camera quality as well. Microphone publishing requests the browser/OS built-in noise suppression, echo cancellation and automatic gain control by default. These are capture constraints, not a dedicated AI denoising model; actual availability and quality depend on the browser, operating system and microphone driver.

## Comments enforcement

The selected comments preference is read from the room, so viewers do not rely on their own local preference. The client prevents sending when comments are disabled, and the migration replaces the chat insert policy so Supabase rejects messages unless the room is active, viewable by the sender and has `comments_enabled = true`.

## Outgoing camera effects and overlays

The Effects & filters and Stickers & GIFs tabs retain creator selections. When a publisher has an active camera and at least one selected effect, sticker or text overlay, Tikora composites the selected visual treatment into a canvas-captured video track and publishes that track as the outgoing LiveKit camera track. The local camera track is retained and restored when the effect pipeline stops or the camera is switched off. Text uses the chosen colour and Bold, Outline or Italic style; sticker catalogue icons are drawn onto the outgoing frame; the latest selected supported filter is applied to the video image.

This browser-side compositor applies to the local host, Co-Host or Multi-Guest camera publisher. It does not modify microphone audio or gameplay screen-share tracks. If canvas capture or publication is unavailable, Tikora reports the error and retains/restores the original camera track rather than claiming that the effect was applied. Only filters explicitly mapped in `src/lib/livekit.ts` have a visual treatment; unmapped catalogue effects pass through unchanged. This is not a server-side Egress/transcoding pipeline.

## Replay and recordings

The replay toggle stores the creator's preference in `live_rooms.replay_enabled`. It does not start a recording. Highlights, replays and clips remain archive surfaces until LiveKit Egress, durable object storage, retention rules, playback and highlight processing are configured and tested.

## Deployment

The verified Tikora Supabase project already records all 35 timestamped migrations in the canonical `public` schema. Do not create a second `tikora` schema, reset the hosted database, or replay the existing migration history. Keep the separate Minglora project untouched. Run `npm run check:live-studio`, the full CI workflow and the Android build after deployment.
