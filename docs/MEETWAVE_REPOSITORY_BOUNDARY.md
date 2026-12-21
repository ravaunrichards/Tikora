# MeetWave repository boundary

MeetWave is maintained in its own repository: https://github.com/ravaunrichards/MeetWave

Tikora remains the platform. MeetWave is the meeting feature only. Tikora LIVE remains separate and unchanged.

## Ownership and integration

- MeetWave owns meeting-specific frontend/backend implementation, meeting database migrations, meeting chat, attendance, invitations, recording metadata, webinars and collaboration workflows.
- Tikora remains authoritative for identity, profiles, friends/blocks, platform messaging, notifications and entitlements.
- Integration must use a documented, versioned, server-validated identity/API contract. Never trust client-supplied user IDs.
- Keep MeetWave room tables separate from Tikora LIVE and direct-call data.
- Never expose Supabase service-role credentials or LiveKit API secrets to clients.

## Extraction status

The dedicated repository preserves its original standalone WebRTC prototype and includes a copy of the merged Tikora MeetWave React screen, CSS, Edge Function, database migration, contract check and architecture record under `integrations/tikora/`.

The extraction is not yet a production-ready standalone service: the React component still requires a Tikora Supabase client adapter and host integration. The extracted SQL is not applied to production, and the Edge Function is not deployed.

## Release gates

- Reconcile the complete Supabase migration history.
- Verify a restorable backup and rollback procedure before production database changes.
- Implement and test the Tikora identity integration contract.
- Run security, browser, mobile, real multi-user media, recording and load tests.
- Deploy independently only after the above gates pass.

LiveKit credential repair is intentionally skipped per the current instruction. Do not modify existing LiveKit credentials or Tikora LIVE services; mark provider-dependent tests as blocked/unverified.
