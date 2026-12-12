# TIKORA LIVE broadcasting

## Modes

- **Video + audio:** host/co-host/multi-guest publishers can send camera and microphone tracks.
- **Audio-only:** the browser client leaves the camera disabled and publishes microphone audio.
- **Gaming:** the client can publish camera/microphone and request screen sharing.

## Session lifecycle

The host starts a LIVE session through the authenticated `live-session-start` Edge Function. It provisions a LiveKit room and stores the session. A host-only `live-session-end` function closes the room and finalizes the database session. A short-lived `livekit-token` function verifies the user, account status, audience visibility, role and safety restrictions before returning room credentials.

## Co-host

Co-host is separate from multi-guest. The host can invite up to three additional broadcasters, and the invited account must accept. Layouts support two, three or four hosts, 1v1, and 2v2. The 2v2 mode requires the host plus one co-host on Team A and two co-hosts on Team B.

## LIVE chat

Chat messages are stored per session, filtered by LIVE visibility and reciprocal block status, and delivered through Supabase Realtime. Viewers can read only sessions they are authorized to watch. Active accounts can send text messages; clients cannot create system messages or pin messages through direct inserts.

## Deployment and remaining checks

Deploy the three Edge Functions with the dedicated TIKORA Supabase project and LiveKit secrets. Before production, verify two-device publishing/subscribing, audio-only browser permission flows, gaming screen capture, reconnect/token refresh, moderation interruption, recording/transcoding and load behavior.
