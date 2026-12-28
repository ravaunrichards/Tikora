# TIKORA Vision — architecture and delivery status

**Product:** TIKORA Vision  
**Integration:** First-class authenticated destination inside TIKORA  
**Identity:** Reuses the existing TIKORA Supabase session and TIKORA Network workspace membership  
**Current delivery branch:** `feat/tikora-vision-foundation`

## Product goal

TIKORA Vision is intended to become a manufacturer-neutral video-security management platform: camera inventory, a multi-camera control room, independent camera screens, two-way audio, PTZ, recording and playback, sensor integration, event automation, remote access, and multi-site operations.

The system must be modular. Camera discovery, camera credentials, media ingestion, camera control, event delivery, recording storage and the browser control plane are separate trust boundaries. A camera's manufacturer appearing in an adapter catalogue is not proof that its exact model and firmware support every capability.

## Existing TIKORA systems that are reused

- TIKORA Supabase authentication and the user's existing account session.
- TIKORA Network workspaces and membership roles for location/workspace scoping.
- Existing paired gateway inventory as a separate computer identity foundation only.
- Existing TIKORA navigation, fullscreen feature shell and 3D camera icon.

**Important separation:** the existing `tikora-network-gateway` is currently a signed host-heartbeat/telemetry agent. It does not scan a LAN, ingest camera media, record footage, provide RTSP/ONVIF access, issue PTZ commands or expose a remote shell. TIKORA Vision must receive its own camera-capable gateway agent and media data plane. Do not widen the existing read-only network gateway's authority to make CCTV appear to work.

## Media and compatibility architecture

### Local Vision gateway

A trusted gateway runs at each camera site, preferably on a small x86-64/ARM computer or supported NVR host. It performs local camera discovery, retains per-camera authentication locally, validates device capabilities, obtains streams and relays only authorized metadata/control requests.

Camera credentials, RTSP URLs and vendor API secrets must remain in a protected local credential store. They must not be written to public database tables, browser storage, analytics events, logs or ordinary gateway telemetry. The cloud inventory stores an opaque device key, model metadata and verified capability flags only.

### Camera standards

- **ONVIF Profile T** is the preferred interoperability target for modern video, imaging, supported events and bidirectional audio.
- **ONVIF Profile G** is the target for compatible edge recording configuration and retrieval.
- **ONVIF Profile M** is the target for analytics metadata and event exchange.
- **RTSP** is a supported stream-ingest transport where enabled by the camera.
- **Vendor adapters** are required for proprietary cameras, consumer Wi-Fi devices, some NVR/DVR systems and devices whose APIs are not standardized.
- **Analog cameras** require a compatible DVR or network video encoder before they can be represented as IP camera channels.
- **USB and mobile cameras** require a local companion/native agent; browser camera capture is not a substitute for a remote CCTV gateway.

ONVIF references:
- Profile T: https://www.onvif.org/profiles/profile-t/
- Profile G: https://www.onvif.org/profiles/profile-g/
- Profile M: https://www.onvif.org/profiles/profile-m/
- Profile S deprecation information: https://www.onvif.org/profiles/profile-s/

### Media router and browser delivery

A dedicated media router such as MediaMTX and/or go2rtc should be deployed inside the Vision media plane. RTSP ingestion remains local to the site where possible. Browser delivery should use an authenticated WebRTC path (or another supported low-latency media protocol) with short-lived authorization, per-camera access checks and server-side stream routing. Never proxy arbitrary user-supplied RTSP URLs from the public API.

The control plane and media plane are not the same service. Camera commands and intercom signalling may use a real-time control channel, while high-bitrate video is routed through the media infrastructure. Reuse LiveKit only where its communication functions are appropriate; do not force all camera ingress or archival video through the general TIKORA LIVE infrastructure.

## Database foundation added in migration 236

Migration `236_Tikora_Vision_Camera_Inventory_And_Layouts.sql` adds:

- `tikora_vision_cameras`: camera identity, model/protocol, state, location label and verified capability metadata.
- `tikora_vision_sensors`: photocell, motion, contact, beam, environmental and other sensor inventory.
- `tikora_vision_events`: timestamped event metadata and severity.
- `tikora_vision_recordings`: recording metadata and opaque storage references, not public playback URLs.
- `tikora_vision_layouts`: user-owned 1/4/9/16-view camera-wall layouts.

All five tables enable row-level security. Camera, sensor, event and recording rows are read-only to authenticated workspace members and are written by the trusted service role/gateway path. Layout writes are owner-scoped and workspace-role-checked. Anonymous access is revoked. The migration publishes camera, sensor and event tables to `supabase_realtime` if that publication is present.

This is an inventory and control-room foundation; it is not a camera stream server. No camera credentials or raw stream URLs are stored in these tables.

## UI delivered in this branch

- First-class TIKORA Vision route in the authenticated navigation and full-screen feature shell.
- Workspace selector based on existing TIKORA Network workspaces.
- Responsive camera wall presets for 1, 4, 9 and 16 tiles.
- Tile-to-camera assignment and saved personal layouts.
- Individual camera details and capability flags reported by the trusted gateway.
- Sensor inventory, recent events and recording-metadata panels.
- Supabase Realtime subscriptions for camera/sensor/event inventory changes.
- Clear schema-not-deployed and media-service-not-connected states.
- PTZ, talk/listen, full-screen feed and playback controls intentionally remain disabled until their authenticated media/control services and physical-device capabilities are verified. No sample feeds or fake success states are used.


## Independent Vision gateway enrollment added in migration 237

Migration `237_Tikora_Vision_Independent_Gateway_Enrollment.sql` adds a dedicated `tikora_vision_gateways` identity registry, short-lived one-time pairing sessions and a gateway nonce ledger. Camera and sensor gateway foreign keys are moved onto the Vision gateway registry, keeping CCTV devices separate from the existing Network host gateway.

The Supabase Edge Function `tikora-vision-gateway` is the custom-auth boundary:
- Browser enrollment verifies the TIKORA access token with Supabase Auth and requires active workspace owner/admin membership.
- Pairing codes are random, single-use, five-minute codes. Only their SHA-256 hashes are persisted.
- The gateway submits a 32-byte Ed25519 public key, receives a random challenge and signs the pairing id plus challenge.
- The Edge Function verifies the Ed25519 signature before the server-only completion RPC marks the gateway active.
- Signed heartbeat, inventory and event requests bind method, full request path, timestamp, UUID nonce and SHA-256 body digest.
- The database consumes each nonce atomically and rejects a replay.
- Owners/admins can revoke a gateway; the signing endpoint accepts only active gateways.

The `vision-gateway/` Node 20+ agent is dependency-free. It can pair, persist a local Ed25519 identity, heartbeat and perform read-only WS-Discovery. The initial agent capability flags explicitly report streaming, PTZ, two-way audio and recording as unavailable. It sends camera metadata only, never credentials, RTSP URLs or video bytes.

## Physical-site discovery check

A read-only ONVIF WS-Discovery probe was run from the connected Windows gateway computer against the standard ONVIF multicast group. It returned zero camera responses. This does not prove that no cameras exist on the property: multicast may be filtered, cameras may be on a different VLAN, or devices may be proprietary/non-ONVIF. No router or firewall settings were changed. No physical stream or camera-control test has been completed.

## Production hardening requirements before live CCTV is enabled

1. Deploy the dedicated Vision gateway enrollment protocol and agent (one-time pairing, device-held Ed25519 keys, signed requests, nonce/replay protection, revocation and capability reporting are implemented in source).
2. Extend the initial WS-Discovery agent with ONVIF model/firmware fingerprinting, Profile T/G/M negotiation and explicit vendor adapter contracts; validate against real camera hardware.
3. Add RTSP credential handling and connection tests locally; redact secrets from errors and logs.
4. Deploy and secure MediaMTX/go2rtc (or an equivalent supported media plane) with private ingress, per-user/per-camera authorization, short-lived stream grants, TLS and capacity controls.
5. Implement WebRTC stream negotiation, reconnect, adaptive substreams, independent camera windows, audio routing, PTZ, imaging and two-way audio only where supported by camera hardware.
6. Implement on-site recording and optional cloud archival with private object storage, retention policies, checksums, signed playback grants and evidence audit records.
7. Implement sensor adapters for dry contacts, GPIO, RS-485/Modbus and supported MQTT/Zigbee/Z-Wave/Matter gateways, with event validation, rate limits and safe automation rules.
8. Add push notifications, schedule/timer engine, camera tours, privacy masks, multi-location maps, role management and an operator/guard workflow.
9. Verify with physical cameras/NVRs from multiple manufacturers and validate loss-of-internet behavior, gateway restart, camera credential rotation, recording continuity, access revocation and load.


## Production deployment snapshot — 2026-12-28

The first database/control-plane deployment is complete:
- Migration 236 is applied in production as native Supabase version `20261228093350`.
- Migration 237 is applied in production as native Supabase version `20261228093355`.
- The dedicated `tikora-vision-gateway` Supabase Edge Function is ACTIVE (version 2) with custom JWT verification disabled at the platform layer because the handler verifies TIKORA user sessions for browser pairing and Ed25519-signed gateway proofs for agent operations.
- The public health endpoint returned HTTP 200 with `ok=true`, service `tikora-vision-gateway`, protocol `1`.
- The production schema contains all Vision camera, sensor, event, recording-metadata, layout and gateway-enrollment tables with RLS enabled. No camera or gateway inventory records were present at the time of deployment.
- The integrated frontend is merged to TIKORA main; the Render frontend auto-deployment must still be checked independently.

The local gateway agent is not yet paired. The connected Windows computer's read-only ONVIF WS-Discovery probe returned zero camera responses. No RTSP stream, WebRTC video, PTZ, intercom or recording/playback acceptance test has been completed. The CCTV media plane remains a separate release phase.

## Current honest release boundary

The feature branch supplies the secure metadata schema, membership policies, application route, responsive control-room shell and regression check. It does **not** yet supply:

- a separate standalone TIKORA Vision repository or independent Render media service;
- deployment of the `tikora-vision-gateway` Edge Function and migrations 236–237 to production;
- installation and owner-authorized pairing of the local Vision gateway agent;
- end-to-end ONVIF discovery on an actual camera VLAN (the current local probe returned zero camera responses);
- RTSP camera authentication and stream ingestion;
- a production MediaMTX/go2rtc media router and authenticated WebRTC delivery;
- PTZ, camera settings and two-way audio calls;
- a recording engine, private media bucket, retention policy and signed playback;
- physical sensor gateway drivers and executable automation;
- physical camera interoperability, recording-continuity and load testing.

These are deliberately not represented as functioning controls. The existing TIKORA Network gateway is not a safe substitute.

## Release procedure

1. Run `npm run check:vision-foundation` and the complete CI suite.
2. Materialize the numbered migration manifest through `scripts/materialize-supabase-migrations.mjs` and replay it on a disposable local Supabase stack.
3. Run Supabase security/performance advisors and review RLS, foreign keys and realtime publication.
4. Merge only after all checks pass and the production migration is deliberately reviewed.
5. Deploy the independent Vision gateway/media plane to a private network/service with required secrets managed by the host, not committed to Git.
6. Perform physical-device end-to-end acceptance tests before enabling live controls or advertising the platform as production-ready.

Do not apply this migration directly to production from this feature branch. Production migration history must be checked again immediately before release.
