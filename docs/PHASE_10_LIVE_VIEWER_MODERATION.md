# Phase 10 — LIVE Viewer Moderation

## Scope

This slice adds the trusted server-side contract for a LIVE host to remove a connected viewer or ban that viewer from rejoining the same LIVE room.

It deliberately does not replace the existing Co-Host or Multi-Guest participant-management flow.

## Actions

The existing `manage-live-participant` Supabase Edge Function accepts two additional host-only actions:

- `remove-viewer`: disconnects a connected viewer and revokes the current LiveKit token. The viewer may rejoin if the room's normal audience rules allow it.
- `ban-viewer`: records a room-scoped ban, then disconnects the viewer and revokes the current LiveKit token. Future authenticated room-access checks deny that viewer for this room.

Both actions require the authenticated LIVE host, an active room, a valid user UUID, and a matching currently connected LiveKit participant. Co-Hosts and Multi-Guest participants must continue to use the existing participant removal flow.

## Security and failure handling

- The ban ledger is protected by RLS and has no client-role table grants. The trusted Edge Function uses the service role after verifying the caller's Supabase session and room ownership.
- Bans are scoped to one `live_rooms.id`, not a platform-wide account ban.
- `can_view_tikora_live_room` retains existing account-block, active-host, host, participant, public-audience and follower-audience rules, with an additional room-ban denial for authenticated viewers.
- The LiveKit token flow already checks `can_view_tikora_live_room`, so a banned viewer cannot obtain a new room token.
- A ban is persisted before the media disconnect. If LiveKit disconnection fails, the response reports `accessRevoked: true` so the host/operator can distinguish database denial from media cleanup.
- A normal removal does not create a persistent ban.
- Deleting the LIVE room cascades its room-scoped ban records.

## Not included in this slice

The host now has a collapsible viewer-management panel in the LIVE chat area. It lists connected remote participants whose signed LiveKit metadata identifies them as viewers, and exposes Remove and Ban actions. Co-Hosts and Multi-Guest participants are intentionally excluded. Report workflow, moderator delegation, timed bans, and cross-LIVE moderation history remain out of scope. The existing LIVE viewer ranking and gift ledgers remain unchanged.

## Data protection

No wallet balances, coin packages, recharge records, gift events, viewer-ranking points, or completed battle history are modified. Existing coin packages remain authoritative and untouched.
