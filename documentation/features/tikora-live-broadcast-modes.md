# TIKORA LIVE broadcast modes

TIKORA offers three distinct creator entry modes, backed by the shared LIVE session, participant, chat, moderation and monetization services.

## 1. Video + Audio LIVE

- Publish camera video and microphone audio.
- Camera flip, camera off, microphone mute, effects, filters, backgrounds and stream-health controls.
- Viewers subscribe to the audio and video tracks.
- Co-hosts publish independent tracks in the same broadcast and can use two-, three- or four-host layouts.
- Multi-guest remains a separate invitation/participation flow.

## 2. Audio-only LIVE

- Publish microphone audio only; camera and screen video publishing are disabled by the mode policy.
- Creator chooses a cover image, avatar or audio waveform visual.
- Include speaker/co-host requests, multi-guest participation, listener chat, likes, gifts, Q&A, polls, moderators, mute/remove/report controls and listener counts.
- Audio-only mode must not create a hidden camera track or expose a camera preview.
- Co-host and multi-guest permissions remain independent and are subject to the session's configured limits.

## 3. Gaming LIVE

- Publish gameplay using native screen capture on supported mobile/desktop clients or a trusted RTMP/WHIP ingress pipeline.
- Optional creator camera overlay and microphone commentary.
- Include game title/category, stream title, preview, chat, gifts, co-hosting, multi-guest, moderators, stream health, replay/recording and discovery metadata.
- Desktop broadcasting may use a capture/encoder application and a short-lived, revocable ingress credential. Never expose LiveKit API secrets or permanent stream credentials to clients.
- Screen-capture permission, OS privacy indicators, capture termination, audio routing, and platform-specific restrictions must be handled by each client.

## Shared platform rules

- All three modes use the same LIVE session lifecycle, discovery, audience membership, moderation, reporting, chat and gift ledger.
- A server-side mode policy controls which media sources a publisher may publish. Client UI hiding a button is not an authorization control.
- Viewer and moderator roles are subscribe-only.
- Co-host is a separate broadcaster role; multi-guest is a separate guest participation system. Do not merge their limits, invitations or UI.
- Gaming stream ingress and screen-share source selection must be validated server-side.
- Do not trust client-provided game metadata, gift totals, viewer counts or payment state.

## Implementation status

The repository contains a shared mode policy module and a database migration defining mode metadata and source types. Android, iPhone and web capture/publishing interfaces, backend endpoints, ingress provisioning, UI, and end-to-end tests are still required. The migrations have not been applied to a Supabase project.
