# TIKORA GameWave — Premium Live Gaming Architecture

## Product decision

GameWave is the unified premium gaming experience inside TIKORA. It supports both:

1. **External gameplay broadcast** — a creator plays a game on a supported phone, tablet, computer or console and shares the device/application display into an existing TIKORA LIVE room.
2. **Integrated games** — games specifically built for TIKORA, rendered in a dedicated game surface and synchronized with the LIVE room.

GameWave extends the existing TIKORA LIVE room lifecycle. It must not create a parallel LiveKit room, duplicate the LIVE token endpoint, or replace MeetWave. Existing LIVE rooms, host/guest participation, moderation, chat, gifts, recording policy and discovery remain authoritative.

## Existing implementation to preserve

The current application already has:
- A `Mobile gaming` LIVE format in `src/App.tsx`.
- A LiveKit screen-share path through `startTikoraScreenShare` / `stopTikoraScreenShare` in `src/lib/livekit.ts`.
- A LIVE video stage and multi-guest layouts in `src/TikoraLiveVideoStage.tsx`.
- Host and guest publishing permissions in the existing LIVE room flow.
- Supabase-backed LIVE room state and existing room moderation.
- Capacitor 9 for the Android application shell.

The existing Mobile gaming mode currently exposes a share-gameplay action and microphone control. GameWave must evolve this path rather than fork it. Existing MeetWave remains a separate meeting product.

## Product experience

### Gaming stage

- Gameplay is the primary surface and retains its dimensions when tool panels open or close.
- Host camera, guest cameras and screen-share tiles are independently placeable in supported layouts.
- The host may select Immersive, Picture-in-picture, Broadcast, Multiplayer or Custom layout presets.
- Panels must not cover essential gameplay controls by default. Docking, edge placement, auto-hide and user-adjustable opacity are supported.
- Layout changes must not disconnect LiveKit tracks or remount the room stage.

### Floating GameWave control dock

The dock is an independently collapsible, keyboard-accessible and touch-accessible layer with controls for:
- Microphone mute/unmute.
- Camera enable/disable where the host platform and publisher role support it.
- Start/stop screen sharing.
- Game audio and stream audio controls where separate tracks are available.
- Voice chat and participant volume.
- Chat, gifts, reactions and notification visibility.
- Guest panel visibility and stage expansion.
- Controller status and supported input mappings.
- Recording state, using the existing LIVE recording authorization and consent flow.

Every control must reflect actual device/provider state. A visual toggle must never claim success before the underlying API confirms the change.

### Controllers and input

Web runtime:
- Detect standard gamepads with the Gamepad API.
- Handle controller connect/disconnect events.
- Show controller name, index, mapping, button/axis state and connection status.
- Provide configurable in-app shortcuts and virtual controls for integrated TIKORA games.
- Use pointer, keyboard, touch and supported gamepad input through a normalized input abstraction.
- Do not intercept browser or operating-system controls outside the GameWave game surface.
- Do not promise that a browser can inject input into arbitrary third-party games.

Native runtime:
- Investigate a dedicated Capacitor Android plugin for MediaProjection-based screen capture and supported controller discovery.
- Request Android runtime permissions through the operating system; explain purpose before requesting.
- Stop capture and release resources on user stop, permission revocation, app termination or stream end.
- Add iOS/native equivalents only where platform APIs and App Store rules permit.
- Never claim unrestricted access to device resources. Access is permission-scoped and constrained by each OS.

External Bluetooth/USB controllers may be used by the operating system or game. TIKORA can detect and use supported controller events in its own integrated game surface, but cannot universally take control of third-party apps or consoles.

### Camera, microphone and audio

- Camera and microphone are separate permissions and controls.
- The host camera can be published alongside gameplay only when the device can capture both concurrently and the OS/browser permits it.
- Audio routing must distinguish game/device audio, microphone, guest voice and stream mix when the platform exposes those sources.
- Avoid duplicate microphone capture and echo loops.
- Keep existing noise suppression, echo cancellation and automatic gain control behavior.
- A denied camera permission must not stop a valid screen-share broadcast; a denied microphone permission must not stop gameplay sharing.
- Explain platform limitations when game/device audio capture is unavailable.

### Guests and permissions

Use existing LIVE host/co-host/guest authorization as the source of truth. Add granular GameWave capabilities without weakening room policies:
- View gameplay.
- Publish camera.
- Publish microphone.
- Share a screen.
- Use in-app game input.
- Join game voice.
- Use chat and reactions.
- Invite participants (host-authorized only).
- Moderate participants (host/co-host authorization only).

Each capability is independently evaluated server-side where it affects room membership, publishing, moderation or game state. Client-only hiding is not authorization. Guests cannot grant themselves permissions. Controller ownership and player-slot assignment must be explicit and auditable.

### Persistent preferences

Persist versioned per-user GameWave preferences through the authenticated TIKORA preference service / Supabase:
- Layout preset and custom panel geometry.
- Dock position, visibility and auto-hide.
- Camera and microphone start preferences.
- Audio routing and per-participant levels.
- Chat, gift, reaction and notification visibility.
- Controller selection and in-app mappings.
- Accessibility options and shortcut mappings.
- Last selected external/integrated game mode.

Persist room-specific host settings separately from personal preferences. Validate and clamp all client-supplied layout geometry and preference values. Never persist temporary permission grants as if they were durable OS permissions. On reload, re-check device permissions and actual device availability.

## Architecture boundaries

| Layer | Responsibility |
|---|---|
| Existing TIKORA LIVE lifecycle | Room creation, status, discovery, host identity and end/leave |
| Existing LiveKit integration | Room connection, screen-share publication, camera/microphone tracks, guest media |
| GameWave frontend | Gaming stage, control dock, layouts, controller status and preferences UI |
| Device capability adapter | Feature detection and permission-scoped web/native device access |
| Integrated game runtime | TIKORA-owned games, input mapping and multiplayer state |
| Supabase | Authenticated preferences, game session metadata and server-authorized game state |
| Existing moderation | Host/co-host permissions, blocks, removals and audit trail |
| Existing recording system | Recording consent, Egress and private storage policy |

Do not expose LiveKit API secrets, service-role keys or provider credentials in the frontend. Do not create a new Render service until a separately deployable backend workload and operational need are demonstrated.

## Data model direction

Before adding migrations, inspect existing user-preference and LIVE room tables to avoid duplicating established storage. Candidate additions, only if no equivalent exists:
- `gamewave_user_preferences`: one versioned preferences document per authenticated user.
- `gamewave_room_settings`: room-scoped host configuration with room foreign key and RLS.
- `gamewave_game_sessions`: optional metadata for integrated games, linked to an existing LIVE room.
- `gamewave_player_slots`: explicit player/controller assignments for integrated games, with host-controlled ownership.

All tables require RLS, least-privilege grants, foreign keys, indexes for actual query patterns, and tests for host, guest, viewer and anonymous access. External gameplay broadcast does not require a new game-session database row merely to share a screen.

## Delivery phases and release gates

### Phase 0 — Repository and behavior audit
- Trace the complete Mobile gaming start/share/stop lifecycle.
- Trace host camera, guest publishing and guest-stage layout behavior.
- Inspect preference storage and RLS patterns.
- Inspect Android project, permissions and Capacitor plugin compatibility.
- Confirm existing tests and current CI baseline.
- Record platform capability matrix: Android Chrome/WebView, desktop browsers, iOS Safari/native and external consoles.

### Phase 1 — Web GameWave control surface
- Build the GameWave dock and layout controls on top of the existing LIVE room.
- Add real state bindings for microphone, camera, screen share, chat and guest panels.
- Keep the gameplay stage mounted and dimension-stable.
- Add Gamepad API detection and controller status without claiming arbitrary third-party input injection.
- Add accessibility, keyboard and touch behavior.
- Add unit/contract tests and mobile/desktop responsive tests.

### Phase 2 — Preferences and permissions
- Add validated, versioned preference persistence using existing account preference conventions.
- Add room-scoped settings only where needed.
- Add host/guest authorization tests and permission revocation handling.
- Verify settings survive reload and account/device changes without treating OS permissions as permanent.

### Phase 3 — Native capture and device adapters

**Android capture architecture decision:** see [GameWave Android Native Capture ADR](./GAMEWAVE_ANDROID_CAPTURE_ADR.md). The approved design uses Android MediaProjection and the official LiveKit Android SDK to publish a distinct, short-lived media participant into the existing LIVE room. The UI must collapse that session into the canonical account so it does not appear as a duplicate guest. The native plugin, token metadata extension, participant collapsing and physical-device verification are still pending; the ADR is a design decision, not a shipped capability.
- Implement Android MediaProjection integration only after Android project and plugin compatibility review.
- Add explicit foreground-service/notification behavior and correct lifecycle cleanup where Android requires it.
- Test capture permission grant, denial, revocation, rotation, backgrounding, incoming calls, app pause/resume and stream termination.
- Evaluate iOS and desktop capture separately; do not infer parity.

### Phase 4 — Integrated games
- Define a versioned game-runtime interface.
- Implement one small first-party game as a vertical slice with synchronized player slots, spectators, host pause/end controls and reconnect behavior.
- Keep game state server-authoritative for competitive outcomes.
- Do not embed third-party games without license, security and sandbox review.

### Phase 5 — Production verification
- Run typecheck, production build, all existing regression scripts and new GameWave tests.
- Test real host + multiple guest accounts on physical Android devices and desktop browsers.
- Verify screen-share, camera, microphone, controller detection, chat, audio, permissions, reconnect and persistence.
- Confirm existing LIVE, MeetWave, messages and guest layouts remain unchanged.
- Deploy only after all mandatory checks pass; report PASS / FAIL / PARTIAL / NOT TESTED honestly.

## Non-negotiable invariants

1. Never create a second LiveKit room for the same TIKORA LIVE broadcast.
2. Never interrupt or unmount the gameplay stage when opening the dock or settings.
3. Never claim camera, microphone, screen capture, game audio or controller access without confirmed runtime support.
4. Never allow guests to bypass host permissions or existing LIVE authorization.
5. Never expose privileged credentials in browser code.
6. Never run destructive migration-history reconciliation or reset hosted data as part of GameWave.
7. Never silently change existing LIVE, MeetWave or messaging behavior.
8. Never mark a feature production-ready based only on static checks or a rendered interface.

## Current status

**Phase 0 partial audit and first web control-surface slice implemented on the feature branch.** The branch now adds a compact-by-default GameWave dock to existing Mobile gaming LIVE publishers, wired to the existing screen-share, microphone and camera actions; a chat visibility control that releases the chat column; saved local preferences for controller monitoring and layout selection; browser Gamepad API connect/disconnect monitoring; and a static integration contract check registered in CI. The dock remains in normal layout flow so it does not cover the gameplay stage.

**Not yet complete:** the preferred layout selection is a saved preference, not yet a custom stage compositor; controller monitoring detects connected gamepads but does not inject controls into external games; Android native MediaProjection-to-LiveKit capture is not implemented (the existing native Android path explicitly reports this limitation); no integrated TIKORA game runtime, game-specific synchronized state, guest controller assignment or full per-guest capability UI has shipped. Real camera + screen capture concurrency, physical controller behavior and multi-account LIVE tests remain release gates. This branch is not production-ready and has not been deployed.
