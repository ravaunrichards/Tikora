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
