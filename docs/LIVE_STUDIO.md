# Tikora Live Studio

## Working room setup

The LIVE Studio setup modal supports Camera, Audio only and Mobile gaming formats; Public, Followers and Invite only audiences; Auto, Standard and High camera quality; comments availability; Co-Host invitations; and a replay preference.

Migration 028 persists `video_quality`, `comments_enabled` and `replay_enabled` on each `live_rooms` row. The host's selected camera quality is passed to the existing LiveKit publisher helper. Standard requests the LiveKit 720p capture preset; High requests 1080p; Auto leaves capture selection to the browser/device. Accepted Co-Hosts and Multi-Guest publishers use the room's selected camera quality as well. Microphone publishing requests the browser/OS built-in noise suppression, echo cancellation and automatic gain control by default. These are capture constraints, not a dedicated AI denoising model; actual availability and quality depend on the browser, operating system and microphone driver.

## Comments enforcement

The selected comments preference is read from the room, so viewers do not rely on their own local preference. The client prevents sending when comments are disabled, and the migration replaces the chat insert policy so Supabase rejects messages unless the room is active, viewable by the sender and has `comments_enabled = true`.

## Preview-only effects

The Effects & filters and Stickers & GIFs tabs retain the selected catalogue choices and local preview overlays. Those effects are preview only; they are not baked into the outgoing LiveKit video track and viewers will not receive them as broadcast effects. A production media-processing pipeline is still required for viewer-visible filters, animated effects and overlays.

## Replay and recordings

The replay toggle stores the creator's preference in `live_rooms.replay_enabled`. It does not start a recording. Highlights, replays and clips remain archive surfaces until LiveKit Egress, durable object storage, retention rules, playback and highlight processing are configured and tested.

## Deployment

The verified Tikora Supabase project already records all 35 timestamped migrations in the canonical `public` schema. Do not create a second `tikora` schema, reset the hosted database, or replay the existing migration history. Keep the separate Minglora project untouched. Run `npm run check:live-studio`, the full CI workflow and the Android build after deployment.
