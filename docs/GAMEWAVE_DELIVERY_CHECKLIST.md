# GameWave delivery status in TIKORA

> **Current release snapshot — 2026-12-28 07:33 UTC**
>
> This status was reconciled against the current GameWave and TIKORA main commits, GitHub Actions, live Render deployments, and the canonical TIKORA Supabase production database. The historical PR and phase notes below are retained for provenance and are not the latest release state.
>
> | Area | Verified current state |
> |---|---|
> | TIKORA main | `564cebcc4b91dcd058ad7f020cc8b945ad4018f2` |
> | TIKORA CI | PASS — [run 52243173258](https://github.com/ravaunrichards/Tikora/actions/runs/52243173258) |
> | Android + website delivery | PASS — [run 52243173259](https://github.com/ravaunrichards/Tikora/actions/runs/52243173259) |
> | TIKORA production backend | LIVE — Render deploy `dep-dcp0tpd6e07s73ccngv0`, commit `564cebcc4b91dcd058ad7f020cc8b945ad4018f2`; health returned HTTP 200 |
> | TIKORA frontend | LIVE — website returned HTTP 200; latest observed static deploy commit `33dd1b5e36a09c00008eedc897190a43f37e6b1c` |
> | GameWave source | `ravaunrichards/GameWave` main `f18e130df4238173c2790bd57be450ddc6a92116` |
> | GameWave CI / integration contract | PASS — [52244306850](https://github.com/ravaunrichards/GameWave/actions/runs/52244306850) / [52244306914](https://github.com/ravaunrichards/GameWave/actions/runs/52244306914) |
> | GameWave frontend | LIVE — Render deploy `dep-dcp0jblckfvc73a82neg`, commit `f18e130df4238173c2790bd57be450ddc6a92116` |
> | Canonical Supabase | Single TIKORA project `wqakxkumflxptmhwktoz`, `ACTIVE_HEALTHY`; migrations 231–235 present, including applied migration 235 `20261228070000` |
> | GameWave functions | `gamewave-state` and `gamewave-broadcast` ACTIVE, version 16, JWT verification enabled |
> | Replay security | Private `gamewave-replays` bucket (50 MiB, WebM/MP4); owner-only object policies and host-owned recording metadata verified |
> | Room security | GameWave tables have RLS; guest media/input/chat permissions default false; inspected GameWave room RPCs are authenticated-only SECURITY INVOKER functions; internal snapshot writers are not executable by anon/authenticated |
>
> ## Current implementation and persistence status
>
> GameWave is integrated through the existing TIKORA parent-auth bridge and uses the canonical TIKORA Supabase/Auth and LiveKit projects. Do not create another project, tenant, or set of credentials. The standalone site and embedded feature are both deployed.
>
> The current GameWave app now contains cross-device account sync for two preference groups: the controller profile and the active layout profile, stored in `gamewave_profiles.preferences` under owner-scoped RLS. This is **partial**, not complete settings synchronization: the saved custom-layout collection, floating-dock position/auto-hide, audio/device levels, camera/microphone preferences, notifications, and all other requested profiles are not all covered by the current cloud snapshot. Local browser persistence remains in use.
>
> The browser application contains gamepad discovery, supported keyboard/gamepad mapping, touch controls within supported games, screen/window capture where browser APIs allow it, host camera/microphone capture, LiveKit room media, composed broadcast output, chat, room gifting, local recordings, and host-owned private cloud replay code. Android integration contains a native MediaProjection video-only capture path; system/game audio capture is not implemented in that native path.
>
> ## Acceptance: PARTIAL — not fully production-ready
>
> The green exact-head CI runs, package builds and Render deployments establish automated build/deployment status, not complete user-facing runtime acceptance. Remaining sign-off includes:
>
> - Two-account/two-device host and guest LiveKit video/audio publishing, playback, reconnect, permission revocation, chat, gifts and moderation.
> - Physical Android MediaProjection permission/start/stop/OS-stop/revocation and device-performance tests. The connected Windows computer had no paired Android device during the latest audit.
> - Physical Bluetooth/USB controller compatibility, per-guest controller assignment/locking and player-isolation tests.
> - Complete independent audio mixing, device selection, game-audio capture and sync; Android native capture is video-only.
> - iOS and external console/capture hardware compatibility; arbitrary third-party game input injection is not supported by browser APIs.
> - Keyboard/screen-reader/touch accessibility, gameplay obstruction, narrow-screen and performance testing on physical devices.
> - Full persistent settings coverage beyond controller and active layout.
> - Production approval and rights verification for gift animations and proprietary game-reference assets.
>
> The latest Supabase advisor also reports project-wide leaked-password protection disabled and broader legacy TIKORA security/performance warnings. The GameWave-specific database permissions inspected in this audit did not expose the GameWave snapshot SECURITY DEFINER functions to anon/authenticated roles. The connected Supabase tools do not provide the Auth leaked-password setting, so that project-wide control remains an external dashboard action.
>
> Render's environment-variable inspection exposes key names only, not values. Server-only variable names are listed on the GameWave static service; inspect those values in the Render dashboard before security sign-off. No secrets were read, changed or copied in this audit.
>
> **Latest audit runtime limitation:** the Windows host had no paired Android device and no Chrome/Edge executable available to the local browser runner. No physical capture test or interactive local browser/media test is claimed. Separate authenticated host and guest clients are still required for end-to-end acceptance.
>
> **Release decision: keep GameWave at PARTIAL.** Do not label it fully production-ready or close the outstanding acceptance gates until each has recorded evidence.
>
> ## Historical implementation provenance
>
> The material below records earlier PR #533 and phase checkpoints. It is retained for traceability only; the current production migration/deployment/CI evidence is the snapshot above.

**Tracking branch:** `feat/gamewave-premium-live-gaming-foundation`  
**PR:** [#533](https://github.com/ravaunrichards/Tikora/pull/533)  
**Latest exact-head verified CI SHA:** `a1cc76cff4d4963c5cedf016c66212f22f955d92`. Tikora CI run `51705310679`, Android/website delivery `51705310649`, Audio Service Integration `51705310738`, and dependency freshness `51705310691` all completed successfully on this SHA. Tikora CI included the GameWave contract check, full automated diagnostics/platform regression scripts, disposable Supabase migration checks, TypeScript check, production bundle build, and responsive UI browser smoke. Android APK/release-variant and APK/AAB/source packaging also passed. Production Supabase bundle verification and stable-release publishing were skipped by workflow configuration; no production deployment was performed. Tikora CI included the GameWave contract check, full automated diagnostics/platform regression scripts, disposable Supabase migration checks, TypeScript check, production bundle build, and responsive UI browser smoke. Android APK/release-variant and APK/AAB/source packaging also passed. Supabase Preview was skipped because no preview migration was needed. Physical-device and real multi-account runtime tests remain outstanding.  
**Latest architecture documentation commit before this checklist:** `d920a61f4bedd1a2149548e8609c689a2398f2bd`

## Status rules

- `NOT STARTED`: no implementation/evidence yet.
- `IN PROGRESS`: work has started but acceptance criteria are incomplete.
- `PARTIAL`: some criteria pass; at least one required criterion is outstanding.
- `BLOCKED`: cannot safely proceed until a named dependency is resolved.
- `PASS`: every criterion for the phase has implementation evidence and required tests.
- `NOT TESTED`: implementation may exist, but the required runtime/device/account verification has not been performed.

A commit, green CI run, screenshot, or static source assertion alone does not make a phase PASS. Each phase must have a recorded commit SHA, CI run(s), test evidence, outstanding defects, and explicit acceptance result.

## Non-negotiable project boundaries

- [x] GameWave remains part of TIKORA Mobile gaming LIVE.
- [x] Reuse the existing LIVE lifecycle and existing LiveKit room; do not create a parallel room for one broadcast.
- [x] MeetWave remains separate and unchanged.
- [x] Existing chat, gifts, moderation, guest layout, and LIVE authorization remain authoritative.
- [x] Never put LiveKit secrets or service-role credentials in client code.
- [x] Never run destructive migration-history reconciliation or reset hosted data.
- [x] Native screen capture requires Android MediaProjection consent and has user-stop / OS-stop cleanup paths in the plugin; physical revocation testing remains pending.
- [ ] Native capture media session must be collapsed into the canonical account roster entry and must not consume a second guest seat.
- [ ] Never claim device capture, game audio, controller injection, or production readiness without real verification.

## Phase 0 — Repository, behavior, and platform audit

**Status: PASS — source, platform, preference, token and roster architecture audit is complete. Runtime/device validation remains in Phases 1 and 3.**

- [x] Trace existing Mobile gaming LIVE entry point in `src/App.tsx`.
- [x] Identify existing LiveKit room lifecycle and screen-share functions.
- [x] Identify existing LIVE video stage and guest-layout integration.
- [x] Identify current GameWave dock integration and browser Gamepad API detection.
- [x] Record architecture boundaries and release gates in `docs/GAMEWAVE_ARCHITECTURE.md`.
- [x] Record Android MediaProjection/LiveKit native-capture design in `docs/GAMEWAVE_ANDROID_CAPTURE_ADR.md`.
- [x] Inspect generated Capacitor Android project and exact versions from the Android delivery artifact: Capacitor 9.2.0, Java 21, Gradle 9.8.2, AGP 9.4.1, compile/target SDK 37, min SDK 26; AGP 9 built-in Kotlin support avoids adding a separate Kotlin Android plugin.
- [x] Trace and extend the server token endpoint for a second native media connection. It now validates `mediaSource`, includes trusted `userId` / `connectionId` / `mediaSource` metadata, and restricts Android tokens to screen-share video only while preserving existing LIVE role checks.
- [x] Audit roster, guest-seat counting, participant resolution, reconnect and moderation behavior for native companion sessions. Supabase `live_participants` and `live_guest_participants` remain the canonical roster/seat source; LiveKit connections alone do not add seats. The media resolver prefers a matching account's active screen-share session. Native stop/OS-stop cleanup is implemented in the plugin; runtime duplicate-roster and reconnect tests remain outstanding.
- [x] Audit existing preferences API/RLS patterns before adding persistence. Existing `account_preferences` has owner-scoped RLS; current GameWave dock/controller preferences are device-local and should remain local until account sync is explicitly required. No new table is justified.
- [x] Produce and verify a platform capability matrix for Android WebView/native, desktop browsers, iOS, and external consoles in `docs/GAMEWAVE_PLATFORM_AND_PREFERENCES_AUDIT.md`.

**Phase 0 exit gate: PASS.** All source/platform/preference audits are documented; server token, canonical identity, roster and seat-count boundaries are explicit. Runtime multi-account and physical-device checks remain required under Phase 1/3.

## Phase 1 — Web GameWave control surface

**Status: PARTIAL — implementation and automated CI acceptance are green on exact code SHA `a1cc76cff4d4963c5cedf016c66212f22f955d92`; real browser media-share lifecycle, accessibility/touch checks, physical-device validation and final LIVE/MeetWave runtime regression remain outstanding.**

- [x] Add compact-by-default GameWave dock.
- [x] Wire microphone, camera and browser screen-share actions to existing LIVE controls.
- [x] Add chat visibility toggle and reclaim stage space when chat is hidden.
- [x] Add saved local dock/layout preference state.
- [x] Add Gamepad API connection/disconnection monitoring.
- [x] Add GameWave contract check to CI.
- [x] Add pointer/touch dock dragging with pointer capture, viewport clamping, persisted device-local coordinates, and keyboard arrow-key positioning (Shift for larger movement).
- [x] Harden drag completion to persist pointer-up coordinates directly and prevent arrow-key dock movement from hijacking keyboard interaction with dock buttons.
- [x] Repair stale guest-stage and guest-layout test assumptions.
- [x] Verify prior CI run on `57e0a6f`: Tikora CI, Android/website delivery, Audio Service Integration, and dependency freshness passed.
- [x] Verify all four CI workflows on exact code SHA `a1cc76cff4d4963c5cedf016c66212f22f955d92`; all completed successfully. Tikora CI `51705310679`, Android/website delivery `51705310649`, Audio Service Integration `51705310738`, dependency freshness `51705310691`.
- [ ] Verify browser share start/stop, cancellation, permission denial, track-ended callback, and reconnect behavior in supported browsers using a real browser session.
- [x] Update remote media-session resolution to prefer an active screen-share track for the matching account when multiple LiveKit connections exist; static GameWave contract assertion added. Runtime multi-session test remains outstanding.
- [x] Make microphone, camera and screen-share UI state follow provider-confirmed operations; a failed screen-share stop preserves the last confirmed state. Runtime error/disconnect reconciliation remains to be verified on real sessions.
- [ ] Verify dock accessibility, keyboard/touch use, narrow viewport behavior, and no gameplay obstruction on physical devices.
- [ ] Verify existing LIVE, chat, guest layouts, gifts, moderation and MeetWave regression suite against final feature branch.
- [x] Map device-local GameWave presets to real local stage layouts: Immersive → Full Screen, Picture-in-picture → Fluid Panel, Broadcast → Spotlight, Multiplayer → Fixed Grid, Custom → existing room layout.
- [x] Add camera picture-in-picture by resolving the same account's camera track separately from its gameplay screen-share track; host preview resolves the native Android companion screen.
- [x] Keep local stage presets separate from room guest-seat capacity; the existing room layout remains authoritative for guest-seat limits.
- [ ] Add optional dock auto-hide and user-adjustable opacity if retained as release requirements in the architecture brief.

**Phase 1 exit gate:** all web control behaviors verified in runtime, all regression/CI checks green on the same final SHA, no UI-only fake states, no unresolved critical defects.

## Phase 2 — Preferences, roles, and permissions

**Status: PARTIAL — device-local dock/layout/controller preferences are retained without adding duplicate account tables; server-derived role capabilities now distinguish host, co-host, accepted guest and viewer. Dedicated game-control endpoints and cross-account/device preference synchronization remain outstanding.**

- [x] Inspect existing authenticated preference service and database schema; the existing `account_preferences` table is owner-scoped, while GameWave dock/layout/controller settings are device-local.
- [x] Decide current GameWave dock/layout/controller preferences remain device-local; no account-synced or room-scoped preference table is justified for the current control surface.
- [ ] Implement validated, versioned persistence using existing TIKORA conventions.
- [ ] Add RLS/least-privilege policies only if new tables are necessary; do not duplicate existing tables.
- [ ] Validate and clamp layout values and controller mappings server-side where persisted.
- [ ] Keep temporary OS permission grants out of durable preference records.
- [x] Add a shared server-derived GameWave capability policy; the existing authenticated `livekit-token` endpoint uses Supabase host/co-host/accepted-guest membership and denies viewer publisher tokens.
- [x] Add automated role-matrix tests proving viewers cannot publish or control, accepted guests can publish room media but cannot administer the game, co-hosts cannot assign controller ownership, and only the host can assign controllers.
- [ ] Apply the same capability policy to dedicated game-control, player-invitation and controller-assignment endpoints when those endpoints are implemented in Phase 4.
- [ ] Test settings across reload, account switch, device change, revoked permission, and stale schema versions.
- [ ] Verify no existing LIVE role, guest seat, moderation or room behavior is weakened.

**Phase 2 exit gate: PARTIAL.** Current device-local preferences are deliberately not duplicated in Supabase; server-derived LiveKit publisher roles and negative role-matrix tests are implemented. Dedicated game-control endpoint authorization, cross-device preference behavior (if later required), and complete role-denial runtime tests remain outstanding.

## Phase 3 — Native Android capture and device adapters

**Status: IN PROGRESS — Capacitor plugin, native LiveKit publisher, Android build wiring and least-privilege token contract are committed; exact-head CI and Android packaging pass. Physical-device and multi-account verification remain pending.**

Reference: `docs/GAMEWAVE_ANDROID_CAPTURE_ADR.md`.

- [x] Confirm Android generated-project build path, package IDs, Gradle/Kotlin versions and Capacitor plugin compatibility from the generated CI artifact.
- [x] Add dedicated Capacitor plugin with typed start/stop methods and a native `screenShareStopped` event.
- [x] Add official LiveKit Android SDK dependency pinned to 2.32.0 (Apache-2.0).
- [x] Configure settings-level JitPack resolution required by the LiveKit Android SDK's dependency setup; verified against the official SDK README.
- [x] Implement Android MediaProjection consent flow; no capture starts before OS approval.
- [x] Implement foreground media-projection service declaration and required manifest permissions.
- [x] Implement native publisher connection to the existing LIVE room using a distinct short-lived connection identity; native connection auto-subscription is disabled.
- [x] Extend the existing token endpoint with validated `web` / `android_screen` media-source metadata without weakening membership/publisher checks; native capture tokens are restricted to `screen_share` video and cannot publish data or subscribe. Edge-function type-check passes.
- [x] Bind native media session to canonical authenticated user identity in trusted token metadata.
- [x] Preserve canonical Supabase roster and guest-seat source; media resolver prefers the matching account's screen-share session. Multi-account duplicate-roster verification remains pending.
- [x] Publish screen track through the official LiveKit Android SDK; preserve existing web session for camera/mic/chat.
- [x] Implement cleanup on user stop, OS projection stop, app teardown through plugin lifecycle, and `disconnectLiveMedia`; runtime verification remains pending.
- [x] Keep browser capture path on supported browsers; route Android to native adapter only on the Android native platform.
- [x] Implement code paths for permission denial/cancel, token failure, OS projection stop, room disconnect and app teardown; physical verification of those paths remains pending.
- [x] Document initial native scope as video-only; game/system audio is NOT IMPLEMENTED and is not advertised.
- [x] Add native static contract checks and CI Android build checks; exact-head Android build/package passed. Dedicated instrumentation tests remain pending.
- [ ] Verify network loss/reconnect, rotation, background/foreground, permission denial/cancel and OS stop on physical devices.
- [ ] Verify on physical Android devices, including Samsung SM-A145P class hardware.
- [ ] Verify host, co-host, accepted guest and viewer authorization with multiple accounts.
- [ ] Verify screen track appears exactly once, under the correct account, without guest-seat inflation.

**Phase 3 exit gate:** native capture, secure token issuance, lifecycle cleanup, canonical roster handling, Android build, permission tests and multi-account physical-device tests all pass. Video-only capture is acceptable for initial release; system/game audio remains explicitly unsupported until separately proven.

## Phase 4 — Integrated TIKORA games

**Status: NOT STARTED**

- [ ] Define versioned first-party game runtime interface.
- [ ] Select one small first-party game as a vertical slice.
- [ ] Implement game surface and normalized touch/keyboard/gamepad input.
- [ ] Implement authoritative server-side multiplayer state and validation.
- [ ] Implement player slots, controller ownership, spectators and reconnect behavior.
- [ ] Implement host pause/end controls and moderation hooks.
- [ ] Prevent clients from forging scores, turns, rewards or competitive outcomes.
- [ ] Review any third-party game licensing, sandboxing and security before embedding.
- [ ] Test multiple players, spectators, reconnect, stale clients and adversarial input.

**Phase 4 exit gate:** one complete playable first-party game is synchronized, server-authoritative, permission-safe and tested with multiple accounts. Gamepad detection alone is not completion.

## Phase 5 — Production verification and release

**Status: NOT STARTED**

- [ ] Run typecheck, lint, production web build, Android build and all project regression scripts.
- [ ] Run all GameWave-specific unit, contract, integration and browser tests.
- [ ] Run Android native permission/lifecycle instrumentation tests.
- [ ] Test real host + multiple guest accounts on physical Android and desktop browsers.
- [ ] Verify LIVE start, share, stop, reconnect, camera, microphone, chat, gifts, audio, guest layouts and moderation.
- [ ] Verify MeetWave and messaging remain unchanged.
- [ ] Verify security scan, dependency/license review, secret scan and migration/RLS safety.
- [ ] Review full diff and ensure no unrelated changes or generated secrets.
- [ ] Resolve all PR review threads and require all mandatory CI checks on the exact merge candidate SHA.
- [ ] Record known limitations and release notes.
- [ ] Obtain explicit user approval before merge/deployment.
- [ ] Merge only after every required phase is PASS and branch protection requirements are satisfied.
- [ ] Deploy only after merge approval; verify deployment health and production smoke tests.
- [ ] Report final PASS/FAIL/PARTIAL/NOT TESTED by capability.

**Phase 5 exit gate:** all mandatory checks and real-device/multi-account tests pass on the merge candidate; no unresolved critical/high defects; user explicitly authorizes release.

## Current next-action queue (ordered; do not skip)

1. [x] Verify exact-head CI on `57f453d31e99ac1f0b5decda0c6231e21ddc6c5b`; all four workflows pass, including Android APK/AAB/source packaging.
2. [x] Inspect the generated Android source artifact and confirm Java 21, Gradle 9.8.2, AGP 9.4.1, Capacitor 9.2.0, compile/target SDK 37, min SDK 26, and Java MainActivity; AGP 9 built-in Kotlin and generated Capacitor registration are used.
3. [x] Implement the Phase 3 native Android MediaProjection plugin and secure native publisher path; exact-head CI passes.
4. [ ] Complete physical-device MediaProjection lifecycle tests and host/co-host/guest/viewer multi-account roster/seat verification.
5. [ ] Close remaining Phase 1 browser runtime, accessibility/touch and LIVE/MeetWave regression gaps.
6. [ ] Finish Phase 2 by applying role capabilities to Phase 4 game-control endpoints and completing runtime role-denial tests.
7. [ ] Complete Phase 4 integrated-game vertical slice.
8. [ ] Run Phase 5 release gates; do not merge/deploy before explicit approval.

## Progress log

| Date (UTC) | Commit / CI | Result | Notes |
|---|---|---|---|
| 2026-12-24 | `57e0a6f724adbcaf8cb82071fa422ace0aac0678` | CI PASS | Tikora CI, Android/website delivery, Audio Service Integration, dependency freshness all passed on this baseline. |
| 2026-12-24 | `61759fc11263d4c440945aa3a9969494dd463d14` | Documentation commit | Added Android native capture ADR. |
| 2026-12-24 | `d920a61f4bedd1a2149548e8609c689a2398f2bd` | Documentation commit | Linked ADR from architecture document. |
| 2026-12-24 | `afc5eab87fda07703dfc3da174712ea55d7e1b8f` | Documentation commit | Added phase-gated checklist; CI runs 51694243907, 51694243914, 51694244069 were observed in progress; no completion claim. |
| 2026-12-24 | `b566394ed25adc5926b88f6fab32b29253498bdd`, `fe860dd29151001f9bd39c64738a7d8c90642af9` | Implementation + test commits | Media resolver prefers the matching account's active screen-share session; static contract guard added. CI for code SHA `8365ac5` passed all four workflows. |
| 2026-12-25 | `a7bbb663a36f4b96ed60589667870a0f9d9c265e` | CI: PARTIAL | Tikora build and Android/website delivery passed; audio integration and dependency freshness passed. Responsive UI browser smoke failed because three external raw GitHub reference PNGs returned `net::ERR_BLOCKED_BY_ORB` in Chromium; no GameWave assertion failed. Run IDs: 51694543941 (Tikora CI), 51694543945 (Android/website), 51694543940 (audio), 51694544051 (dependency). Android artifact source confirms Java 21, Gradle 9.8.2, AGP 9.4.1, Capacitor 9.2.0, compile/target SDK 37, min SDK 26, Java MainActivity. |
| 2026-12-25 | `69bcffa` / `bbdfc42` | Native token groundwork | Existing `livekit-token` endpoint accepts validated `android_screen` only for publisher requests, includes trusted source/account metadata, and restricts that token to `screen_share` video (no data publishing or subscriptions). The first CI attempt exposed a stale assertion in `tests/livekit-client-recovery.test.mjs`; corrected in `892e4ad`. |

| 2026-12-25 | `ce1a45065028be723d11e5057d6463a6bbe42128` | Phase 1 dock interaction repair | Wired pointer drag/pointer capture and keyboard arrow-key movement into the rendered dock after CI exposed missing handlers. Exact-head CI passed all four workflows on this SHA: Tikora CI `51704761570`, Android/website delivery `51704761467`, Audio Service Integration `51704761459`, dependency freshness `51704761490`. |
| 2026-12-25 | `a1cc76cff4d4963c5cedf016c66212f22f955d92` | Phase 1 dock interaction hardening + exact-head CI PASS | Pointer-up now persists coordinates calculated from the release event (not a potentially stale rendered rect); arrow keys only move the dock when the toolbar itself is focused, not when a child button is focused. Exact-head workflows all passed: Tikora CI `51705310679`, Android/website delivery `51705310649`, Audio Service Integration `51705310738`, dependency freshness `51705310691`. Production Supabase bundle verification and stable release publishing were skipped; no deployment. Browser share lifecycle and physical-device/multi-account runtime tests remain NOT TESTED. |

## Update protocol

After every meaningful implementation step:
1. Update the relevant checkbox(es) and phase status.
2. Record commit SHA and exact CI run(s).
3. Record tests run and results; separate automated tests from physical-device/account tests.
4. Record defects, blockers, and deferred scope.
5. Re-evaluate the phase exit gate.
6. Do not mark a phase PASS until every required item has evidence.
7. Re-read this checklist before starting the next phase.

| 2026-12-25 | `789a8af`–`069c471` | Native Android implementation | Added typed Capacitor bridge, Kotlin MediaProjection/LiveKit plugin, generated Android Gradle/manifest/MainActivity wiring, pinned LiveKit Android 2.32.0, route Android share/stop through the plugin, include native source in delivery artifact, and update the ADR. Physical-device tests remain pending. |
| 2026-12-25 | `e887fb21276f80caf04427924e9acdf0e3a560c1` | Exact-head CI PASS | Tikora CI incl. responsive browser smoke + GameWave contract checks (51697628857), Android/website delivery (51697628786), Audio Service Integration (51697628809), and dependency freshness (51697628760) all passed. Phase 1 remains PARTIAL because real browser/runtime, accessibility, provider-state, layout-composition, and full LIVE/MeetWave regression acceptance are not yet evidenced. |
| 2026-12-25 | `3e5cd5b`–`dc1d791` | Phase 1 defect repair | Fixed microphone dock state to update only after LiveKit confirms success; added a regression assertion and corrected its regex. No CI workflow run is currently returned for the final fix SHA; do not treat this repair as CI-passed yet. |
| 2026-12-25 | `62f45b0` | Phase 0 PASS | Completed platform capability and preference/RLS audit. Confirmed GameWave device-local preferences use existing localStorage; existing account_preferences and live_rooms settings patterns are documented; no new migration/table is needed for current controls. |


| 2026-12-25 | `57f453d31e99ac1f0b5decda0c6231e21ddc6c5b` | Exact-head CI PASS | Tikora CI + responsive browser smoke (51699657781), Android/website delivery (51699657800), Audio Service Integration (51699657766), and dependency freshness (51699657718) all passed. Android APK/AAB/source packaging succeeded; stable-release publishing was skipped. Artifact: `Tikora-Android-and-Website` (ID `17815050404`, SHA-256 `1ef71f3651bad47aae41f66b5f716a255e5b955670e6b998ca255499da578118`). Added same-account camera PIP, local stage preset mapping, guest-seat-capacity isolation and provider-confirmed screen-share error handling. Physical-device tests remain pending. |


| 2026-12-25 | `f37f8773a44f150e47c34dd5045cddae18e41747` | Exact-head automated CI PASS; Phase 1 remains PARTIAL | Corrected the GameWave contract assertion to require guest-seat capacity to use the same active stage layout rendered by the room. Tikora CI `51702080364`: GameWave contract, automated diagnostics/platform regression, disposable Supabase migration validation, TypeScript, production build and responsive UI browser smoke all passed. Android/website delivery `51702080329`, Audio Service Integration `51702080372`, and dependency freshness `51702080347` passed. The browser smoke validates responsive navigation/appearance, not live `getDisplayMedia` lifecycle. Physical-device, live-room, accessibility/touch and multi-account tests remain outstanding. No phase advance, merge or deployment.


| 2026-12-26 | `feat/gamewave-role-capability-hardening` | Phase 2 permission foundation | Added shared server-derived host/co-host/accepted-guest/viewer capabilities; wired the existing `livekit-token` endpoint to that policy; added automated role-matrix tests and CI contract assertions. No new migration/table added because current GameWave controls remain device-local. Dedicated game-control endpoints and runtime multi-account tests remain outstanding. |
