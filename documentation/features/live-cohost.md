# TIKORA LIVE co-host

## Product definition

Co-host is a multi-broadcaster LIVE mode: the host and up to three co-hosts publish independent camera/microphone tracks into the same LiveKit room. This is separate from multi-guest participation.

## Layouts

- `grid_2`: exactly two active hosts.
- `grid_3`: exactly three active hosts.
- `grid_4`: exactly four active hosts.
- `versus_1v1`: exactly two active hosts.
- `versus_2v2`: exactly four active hosts, with the host and one co-host assigned to Team A and two co-hosts assigned to Team B.

The database rejects a layout unless its required number of independent hosts is active.

## Workflow

1. The host starts a LIVE session.
2. The host searches for an active creator and sends a time-limited invitation.
3. The invitee accepts or declines.
4. Acceptance reserves a co-host role in the database.
5. For 2v2, the host assigns each co-host to Team A or Team B; the database enforces a two-versus-two split before the layout can be selected.
5. The invitee joins the same LiveKit room and receives publish permissions from the server-issued token.
6. The host changes the layout or removes a co-host; a co-host can leave voluntarily.

## Security

- All invitation and layout changes use authenticated database RPCs.
- Invitation rows are readable only by the inviter and invitee.
- Direct client writes to invitation rows are revoked.
- Active account status and reciprocal block relationships are checked.
- Co-host roles cannot be self-assigned through a request body.
- Tokens are short-lived and issued by a server-side Edge Function.

## Current limitations

- The first implementation supports browser camera/microphone and gaming screen-share publishing.
- Layouts are selectable and persisted; advanced compositing, server-side recording, moderation overlays, and mobile-specific tile optimization remain future work.
- No production TIKORA Supabase or LiveKit environment has been verified by this repository change alone.
