# TIKORA GameWave — production release and rollback runbook

**Status: NOT RELEASE-READY.** This runbook is the controlled release path. It does not authorize bypassing the release gates below.

## Current deployment boundaries

- TIKORA Supabase project: `wqakxkumflxptmhwktoz`.
- Live TIKORA database currently records Academy through global migration 189.
- GameWave's 18 integrated module migrations are 190–207; TIKORA-owned Admin Controls are 208.
- Standalone GameWave uses its own development project and its 18 applied module migrations. Do not point TIKORA production at that project.
- Integrated GameWave must reuse TIKORA's existing Supabase Auth client/session, Supabase project, LiveKit project and server-side LiveKit credentials.
- `gamewave-state` and `gamewave-broadcast` are not yet deployed to TIKORA production.
- Never expose `SUPABASE_SERVICE_ROLE_KEY`, LiveKit API secrets or other provider secrets through browser/Vite variables.

## Mandatory release gates

Do not begin production deployment until every gate has evidence on the exact release commit:

1. **Repository and CI**
   - TIKORA PR #534 is reviewed, non-draft and mergeable.
   - All required CI workflows pass on the exact head commit: diagnostics/regression tests, type-check, production build, browser smoke, audio contract, dependency audit, disposable migration reset and database tests.
   - Standalone GameWave CI passes on its merged main head.
2. **Database**
   - Manifest contains exactly 208 contiguous entries.
   - Academy remains 187–189; GameWave remains 190–207; Admin Controls remains 208.
   - All 208 migrations apply from a clean disposable Supabase stack and `supabase test db` passes.
   - Confirm each migration file's Git blob hash equals its manifest provenance hash.
   - Take a verified backup / confirm point-in-time recovery before production schema changes.
3. **Backend and security**
   - Deploy only the two GameWave Edge Functions to the existing TIKORA project with JWT verification enabled.
   - Verify authenticated host/player/spectator role enforcement, RLS, rate limits, invite expiry, moderation and ban rejoin denial.
   - Verify LiveKit credentials are present only as server-side secrets and belong to TIKORA's existing LiveKit project.
4. **Product behavior**
   - Real two-account/two-browser multiplayer, invite, spectator, moderation, reconnect and host-leave tests pass.
   - LiveKit publish/subscribe, host/guest camera and microphone, screen capture, game audio and voice audio are verified with real devices.
   - Supported physical controller matrix passes.
   - Gameplay-preserving controls, persistent layouts and permissions pass regression tests.
5. **Native and platform**
   - Android permission, capture, stop, background/foreground and reconnect tests pass on supported physical devices.
   - iOS native capture and desktop packaging are implemented and independently built/tested before claiming cross-platform release.
   - Accessibility, keyboard/screen-reader, reduced-motion and performance/load budgets pass.
6. **Staging**
   - Deploy to staging first, run the complete smoke suite, verify TIKORA Live, MeetWave, messaging, audio and Academy remain healthy, and rehearse rollback.

## Controlled deployment order

1. Record the exact release commit, current Render deployment IDs, current Edge Function versions and live migration version 189.
2. Confirm backup/PITR readiness and save a pre-release verification report.
3. Deploy the reviewed frontend build with GameWave disabled or in maintenance mode.
4. Apply migrations 190–208 using TIKORA's manifest/materialization deployment workflow. Do not use an unreviewed direct `supabase db push`.
5. Deploy `gamewave-state` and `gamewave-broadcast` from the same reviewed commit to the existing TIKORA Supabase project. Verify JWT settings and function health.
6. Verify the existing LiveKit server-side secrets without printing or copying secret values.
7. Run staging smoke tests and inspect logs/metrics. Verify no duplicate LiveKit room or second publisher is created by embedded GameWave.
8. Enable GameWave through the TIKORA Admin Centre only after the above checks pass.
9. Roll out gradually, monitor errors, latency, reconnects, CPU/memory, media quality and support reports.
10. Record the final release commit, migration versions, function versions and deployment IDs.

## Rollback procedure

### Immediate feature containment
1. In TIKORA Admin Centre set GameWave to **disabled** and **maintenance mode**. This hides/gates the GameWave navigation and GameWave LIVE entry while leaving TIKORA Live and MeetWave available.
2. If the Admin Centre is unavailable, roll back the frontend to the last known-good TIKORA deployment and disable the GameWave route/Go LIVE format in that release.
3. Stop new GameWave sessions. Do not terminate unrelated TIKORA Live or MeetWave rooms.

### Application and function rollback
4. Roll the frontend/Render service back to the recorded pre-release deployment.
5. Restore the last known-good versions of `gamewave-state` and `gamewave-broadcast` from the recorded deployment artifacts. Keep JWT verification enabled.
6. Verify TIKORA authentication, Live, MeetWave, messaging, Academy and the audio service remain healthy.

### Database safety
7. **Do not blindly drop GameWave tables or run destructive reverse SQL.** The GameWave migrations are additive and may contain live room, moderation or audit data.
8. Leave applied migrations 190–208 in place while the feature is disabled. Prefer a forward-only corrective migration for schema defects.
9. Restore the database from backup/PITR only when data corruption or an unrecoverable schema issue requires it, with a reviewed recovery plan and explicit approval.
10. Reconcile the migration manifest and database migration history before any subsequent deployment.

### Recovery exit criteria
11. Confirm the feature is disabled, no new GameWave sessions can be created, and all unaffected TIKORA services pass smoke tests.
12. Preserve logs, deployment IDs, failed request IDs and incident timeline.
13. Re-enable GameWave only after a corrected release passes all mandatory gates again.

## Known incomplete release blockers

The current product still has only two playable integrated game prototypes; Layout Studio has limited presets and local-only profiles; the full floating control centre and independently configurable guest permissions are incomplete; iOS native capture and desktop packaging are not complete; physical-device, multi-client, accessibility, performance and production rollback rehearsals remain outstanding.

A green web build or migration test alone is not production readiness. Mark each gate PASS only with direct evidence from the exact release commit and supported devices.
