# TIKORA LIVE platform

This is the implementation contract for TikTok-style LIVE experiences in TIKORA. LiveKit supplies realtime audio/video transport; Supabase stores application state, discovery, chat history, gift ledger, battles, and reports.

## Core broadcast
- One LiveKit room per broadcast.
- Host publishes camera/microphone; viewers join subscribe-only.
- Short-lived participant tokens are issued only by the trusted backend after TIKORA authentication, visibility checks, bans/blocks checks, and role-capacity reservation.
- LiveKit webhooks must be verified against the raw request body before updating presence or ending sessions.

## Separate participation systems
- **Co-host:** each host/co-host is an independent broadcaster. Support 2-, 3-, and 4-host layouts and team layouts. A co-host role has its own camera/microphone tracks and creator identity.
- **Multi-guest:** guests are audience participants invited into a separate guest participation flow. Guest slots, permissions, requests, and layouts remain distinct from co-host slots.
- The database records roles independently; never infer co-host from guest status.

## Viewer experience
- LIVE discovery, preview, join/leave, live chat, likes, pinned messages, Q&A, polls, share, follow, report, block and creator profile navigation.
- Viewer tokens cannot publish audio/video.
- Moderators can be granted app-level moderation actions, but never room-admin credentials.

## Creator tools
- Camera/microphone controls, filters/effects, backgrounds, stream health, goals, analytics, replay/recording, scheduled LIVE, moderator management, subscriber-only LIVE, LIVE shopping and battles.

## Battles and gifts
- Battle score and gift credit must be derived from confirmed server-side ledger events.
- Never trust client-supplied coin values, gift totals, team scores, or payment status.
- Make payment/webhook processing idempotent and reconcile purchases before crediting a creator wallet.
- Apply platform fees, creator eligibility, payout thresholds, regional restrictions, refunds, chargebacks and fraud controls.

## Moderation and safety
- Enforce account bans, LIVE eligibility, age requirements, block lists, room visibility and rate limits before issuing a token.
- Support moderator roles, comment filters, slow mode, mute, remove participant, report, safety escalation and audit history.
- Every moderation action must be authorized server-side and logged.

## Deployment and validation
- Configure LiveKit credentials and webhook URL in the secret manager.
- Apply the SQL migration only to the dedicated TIKORA Supabase project after review.
- Implement the application API adapter and mobile/web LiveKit clients.
- Test host/viewer permissions, co-host limits, guest limits, reconnects, room teardown, webhook replay, concurrent invites, chat abuse, gift idempotency and load.
- This repository currently provides server-side primitives and schema foundations, not a finished mobile/web LIVE UI or production payment/monetization system.
