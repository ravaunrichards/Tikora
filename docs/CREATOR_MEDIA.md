# Creator camera capture and post sound

## Create

The Create composer offers three independent inputs: device camera capture, photo/video file selection, and an optional audio attachment. Camera capture uses the browser's environment-camera capture hint; the operating system or browser decides whether to open a camera app or file picker, and permission/device support is required.

Image and video preview uploads retain the existing 2.5 MB browser-composer limit. Sound attachments accept MP3, M4A, AAC, WAV, OGG and WebM audio up to 1.5 MB. A post may contain text, image/video, audio, or a combination. Audio-only posts remain ordinary feed posts with the attached soundtrack player.

## Creator Studio media upload

Creator Studio → Camera & media now includes an authenticated **Upload to Tikora** action for the selected image or video. It uploads the file to the private `tikora-media` bucket under the signed-in user's `posts/<user-id>/` storage path. The button reports upload success or the returned storage error and prevents accidental duplicate uploads of the same selected file during that screen session.

The current Storage policy allows JPEG, PNG, WebP, GIF, MP4 and WebM files up to 25 MB. Sign-in and the configured Supabase project are required. This action stores the private object; it does not publish a post or create a separate searchable media-library record.

## Private storage and audience access

Audio is stored in Tikora's existing private `tikora-media` bucket under the authenticated creator's `posts/<user-id>/` path. Migration `026_post_audio_soundtracks.sql` adds `posts.soundtrack_path`, expands the bucket MIME allow-list, and grants soundtrack reads only when the linked post is visible to the signed-in viewer: owner, public post, or follower of the creator for followers-only posts. The client receives short-lived signed URLs only after the Storage policy allows the read.

The soundtrack is a distinct audio attachment with a user-controlled player. It does not replace the post's existing image/video `media_type`, so video gifting and existing post-media behaviour remain unchanged. Tikora does not autoplay creator audio.

## Limits and production notes

The camera capture hint is not a guarantee that every Android WebView or browser will launch a native camera; test the deployed app on target devices and confirm camera permission prompts. Audio upload supports only the listed formats and enforces the 1.5 MB composer limit. These attachments are playback tracks, not an automatic video-audio mixing/rendering pipeline. Creators must upload audio they own or have the right to share.

Apply Tikora Supabase migrations `001`–`028` to the dedicated Tikora project before deploying this client update. Do not apply Tikora migrations to an unrelated Supabase project.

## Video recording, editing and processing

The Publishing Studio photo editor can crop and resize still images to original, square, portrait or landscape frames and apply warm, monochrome, vivid or soft filters. Animated GIFs are preserved unchanged so the animation is not flattened. The Publishing Studio video editor can record a camera/microphone clip in a secure browser context and export a real WebM file. For an existing video it supports start/end trimming, center crop to original/portrait/square/landscape frames, warm/mono/vivid/soft looks, an optional text overlay, creator/cinematic/story/monochrome templates, and fade-in/fade-out transitions. A separately recorded microphone voiceover can be mixed with the source audio during export. Export renders the selected interval in real time with Canvas and MediaRecorder; original audio is retained when the browser exposes a capture audio track. Browser support and device permissions vary, so test on the target Android WebView and iOS browser before release. Keep the editor open during export.

Published and scheduled video posts are enqueued by a database trigger for server-side FFmpeg processing. The dedicated `tikora-media-processor-v2` Render background worker normalises uploaded video to H.264/AAC MP4, limits the maximum frame dimensions, and applies MP4 fast-start metadata for quicker progressive playback. It uses the private Storage bucket and a service-role key held only in the worker environment. The original upload is retained; the post and media record are switched to the processed output only after successful transcode and upload.

To activate the processor, sync the Render blueprint and set `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` on the new worker. The key must remain server-side and must never be added to Vite/client variables. The Phase 5 migration must be applied to the dedicated Tikora Supabase project before queueing production jobs. The worker is not live until the Render resource is created and its environment is configured.

Tikora does not yet have a contracted music-rights catalogue/provider integration or adaptive HLS/DASH rendition delivery. Creators must upload audio they own or are licensed to use. The current transcoder creates progressive MP4, not adaptive streaming.

## Licensed music provider

The Publishing Studio includes an Epidemic Sound catalogue picker. Tikora proxies search and track downloads through the authenticated media service; the provider key is never sent to the browser. The platform sends a stable SHA-256 pseudonymous user identifier to the provider. Published posts enqueue an export-usage report; scheduled posts are queued only when the scheduler releases them as published. The Render media worker sends the report and records success/failure in `licensed_music_usage_jobs`.

Set `EPIDEMIC_SOUND_API_KEY` only in the Render media service and the Tikora media-processing worker. The provider's Free tier is for prototyping and cannot be used to launch; a paid commercial plan is required for end-user publishing rights. Epidemic Sound currently describes Scale as including a commercial licence and end-user coverage for social, in-app, web and digital-ad use, subject to the stated user eligibility and terms. Higher-volume or bespoke uses may require a Custom agreement. Do not enable public publishing with a prototype-only key.
