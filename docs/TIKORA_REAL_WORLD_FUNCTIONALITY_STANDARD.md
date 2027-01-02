# TIKORA Real-World Functionality, Device Resource Integration & Zero-Dead-Feature Standard

**Status:** Mandatory engineering and release-acceptance standard  
**Applies to:** TIKORA web, Android, standalone products, integrated modules, administration, backend services, APIs, data stores, CI/CD and production operations.

## 1. Product rule

TIKORA must be usable, not merely visible. A screen, button, menu, toggle, form, workspace, API route, dashboard or device control is not complete because it renders or because its source code exists. It is complete only when the intended user workflow succeeds against the real authorized service and produces the expected result.

This standard is a release gate for new work and for retrospective review of existing functionality. It supplements, and does not replace, each module's product specification, security policy, device compatibility requirements or acceptance tests.

## 2. No simulated operation presented as real

- Every interactive control must have a real action, a valid navigation destination, or be explicitly disabled with a clear explanation.
- Forms must validate inputs, submit to the authoritative backend, handle server responses and show the persisted result.
- Search, filters, sorting, pagination, downloads, uploads, playback, sharing and export must operate on real data or files.
- Settings must persist to the correct account/device scope and be applied by the relevant runtime.
- Dashboards and analytics must read authoritative records and disclose the reporting window, data freshness and unavailable sources.
- Progress states must be driven by actual operation state. A spinner must stop on success, failure, cancellation or timeout.
- Success messages must follow confirmed success from the service. Errors must preserve useful, sanitized diagnostic context.
- Demo fixtures must be isolated behind an explicit development-only mode and must never silently fall back in production.
- Do not fabricate users, online counts, streams, payments, balances, revenue, notifications, analytics, device capabilities, health checks or deployment states.
- If a provider is missing, disconnected, unauthorized or unhealthy, report the real state and provide a supported recovery path.

## 3. Required operation lifecycle

User-visible asynchronous work must represent the real lifecycle:

1. **Not configured** — required credentials, provider setup or account authorization is absent.
2. **Unavailable** — the required platform API, hardware, network or provider cannot currently be used.
3. **Ready** — configuration and preconditions have been checked; no operation is implied to be running.
4. **Processing** — a real request or device operation has started and has not yet reached a terminal state.
5. **Completed** — the authoritative service confirms success and the result can be read or used.
6. **Failed** — the actual operation failed; show a sanitized reason and retry/recovery options where safe.
7. **Cancelled** — the user or system stopped the operation and cleanup completed.

Never infer success from a button click, HTTP request dispatch, queued job, optimistic local update, build submission or page load. Reconcile optimistic UI with the authoritative result.

## 4. Device resources and capability-aware operation

Use progressive enhancement. Detect capabilities without activating hardware; request permission only in response to a clear user action. Check the actual permission, device availability and operation result each time the feature is used.

| Resource | Web/browser path | Native/OS boundary |
|---|---|---|
| Camera and microphone | Secure-context getUserMedia, device enumeration, MediaRecorder and WebRTC where supported | Android/iOS runtime permissions and supported native capture APIs |
| Screen/application capture | getDisplayMedia where the browser exposes it; explicit user selection and browser indicators | OS-approved screen capture APIs and foreground-service/consent rules |
| Files and storage | File picker, drag/drop, File System Access where available, downloads and origin-scoped storage | Android/iOS document picker, scoped storage and share sheets |
| Notifications | Notification permission, service worker and push subscription where supported | Native push permission and registered provider/device tokens |
| Bluetooth and USB | Web Bluetooth/WebUSB only on supported browsers and device classes, with user-initiated pairing | Native plugin/SDK and explicit device permissions |
| Controllers | Gamepad API, mapping and disconnect/reconnect handling | Native controller input bridge where available |
| Location | Geolocation only after user permission and only for a disclosed purpose | Native location permission and OS background limits |
| Hardware acceleration | Feature-detect WebGL/WebGPU, codecs and browser media capabilities; provide fallbacks | Native codec/encoder/decoder APIs where supported |

Rules:
- Never claim arbitrary access to other apps, private files, background microphone/camera, unrestricted Bluetooth, or device internals that the platform does not expose.
- Do not request all permissions at install or page load. Ask just in time, explain the purpose and handle denial/revocation.
- Device-specific controls must be hidden or honestly disabled when unsupported; do not route unsupported controls to unrelated settings.
- Release tests must cover permission granted, denied, revoked, device missing, device disconnected, app backgrounded, browser unsupported and recovery/retry.
- Browser and Android behavior must be tested separately. A browser smoke test is not proof of native hardware integration.

## 5. Workspace and module acceptance

Every workspace must be reviewed as a real product workflow, not a static destination.

| Product area | Minimum functional proof |
|---|---|
| TIKORA social | Authenticated feed retrieval, profile identity, publishing, engagement, privacy enforcement, messaging and notifications |
| MeetWave | Authenticated meeting creation/join, real participant signaling, LiveKit publish/subscribe, permissions, reconnect and leave/cleanup |
| GameWave | Actual game launch/play loop, input handling, room membership, multiplayer synchronization and separately authorized broadcast capture |
| MixWave | Real audio input/output, transport controls, mixer state, effects/audio processing and supported export/recording |
| Tikora Academy | Authenticated course/lesson access, progress persistence, enrolment/authorization and admin course operations |
| Tikora Administrator | Server-authorized administrative reads/writes, role restrictions, audit trail and safe failure handling |
| Tikora Network | Real gateway pairing, device identity, telemetry, configuration actions, authorization and recovery; no simulated router state |
| Nightstream | Product-specific age/access enforcement, authorized streaming workflows, moderation and administrator access rules |
| Other modules | Their own approved acceptance matrix, real data source, permission model, operational states and end-to-end tests |

Standalone and integrated deployments must both be verified when both are in scope. Shared identity, profiles, permissions, media, payments and service infrastructure must have one documented source of truth; do not create parallel identity or ledger systems.

## 6. Backend, data and integration requirements

- Use server-authoritative operations for money movement, permissions, moderation, room membership, ranking, entitlement and other security-sensitive state.
- Enforce authorization at the database/API boundary, not only by hiding frontend controls.
- Validate all inputs and external webhook signatures; use idempotency for retried commands and payment events.
- Apply least privilege, private storage, bounded queries, rate limits, safe error handling and audit trails for sensitive operations.
- Keep database migrations ordered, uniquely versioned, provenance-checked, non-destructive and reconciled against production history before release.
- Do not treat an Edge Function being deployed, an endpoint returning HTTP 200, or a service reporting healthy as proof that a complete business workflow works.
- Test real provider sandbox/live modes distinctly. Never label a sandbox transaction as a production payment.
- Preserve existing working providers, checkout methods, user records, credentials and administrative permissions. Never reset shared credentials or perform destructive migrations without explicit authorization and a recovery plan.

## 7. Test evidence required

For each feature, maintain a traceable acceptance record with:
- Requirement and user journey.
- Frontend control/component and route.
- Backend endpoint/function and authoritative data source.
- Authentication, role and ownership checks.
- Device/browser/native capability and permission requirements.
- Test fixture strategy (synthetic data only in isolated test environments).
- Positive, negative, permission-denied, retry, timeout and recovery cases.
- Test command, result, timestamp, commit and environment.
- Production smoke result where production verification is authorized.

Minimum test layers: unit, contract, database/migration, integration, browser end-to-end, native/device, security/authorization, accessibility/responsive, production smoke and regression. Mark a layer not applicable only with a written reason. Clearly distinguish automated emulation from physical-device testing.

## 8. Release gates

A feature or service cannot be marked production-ready until:
- Its acceptance criteria are mapped to working user journeys.
- No required control is dead, decorative or falsely successful.
- Real data and service connections are verified.
- Permissions, authorization, RLS and administrative boundaries are tested.
- Failure, timeout, cancellation and recovery states are tested.
- Relevant builds, tests and regression checks pass.
- Required device/browser tiers are verified and unsupported capabilities are disclosed.
- The deployed commit, service, environment and health are confirmed.
- Logs and monitoring report real operations without leaking credentials or personal data.
- Documentation reflects the deployed implementation and outstanding limitations.

A successful build, deployment, health endpoint or visual screenshot alone cannot pass these gates.

## 9. Retrospective audit and honest closure

For existing modules, inspect routes, controls, forms, TODO/FIXME markers, placeholder commands, demo fallbacks, API calls, database policies, provider configuration, service deployment settings and test coverage. Prioritize by user impact, security, data integrity and production criticality.

Record each item as implemented, verified, not configured, unsupported, blocked by owner/provider, or defect. Do not convert blocked or unsupported items into completed work. Resolve every achievable defect in the assigned scope, preserve working functionality, and identify external owner actions precisely.

## 10. Device and platform limits

Web applications operate within browser and OS security boundaries. Some functions require HTTPS, browser support, a user gesture, permission, a native application, an OS service, vendor SDK, provider account or physical peripheral. TIKORA must explain these limits rather than claiming unrestricted device access. Native bridges must be narrowly scoped, permission-aware, reviewed and tested on the target OS version.

## 11. Ownership

This standard applies to all maintainers, automation agents, repositories, integrated modules and standalone products in the TIKORA ecosystem. It is a mandatory engineering and release criterion. Product-specific acceptance requirements may be stricter; they must not weaken this standard.


## Production deployment and auto-deploy gates

A successful build is not permission to publish an unverified product.

- Every production deployment path must run the platform release-readiness gate before publishing, promoting, or triggering a production deploy.
- Every Git-connected Render production service must use **After CI Checks Pass** (`autoDeployTrigger: checksPass`) rather than **On Commit**. Services that cannot use CI-gated auto-deploy must have automatic deployment disabled and deploy only through a workflow that runs the same release gate.
- The standard workflow must run on every branch that feeds a deployable service, not only the default branch. A service linked to a feature or implementation branch must receive the same checks on that branch.
- The release gate must inspect the live deployment configuration and block release while any production service remains on commit-triggered deployment, while any workspace remains audit-required/blocked/not-configured, or while any required workflow lacks current evidence.
- A `checksPass` setting is necessary but not sufficient: the actual user workflows must still pass end-to-end acceptance tests. A green build alone does not establish that a workspace is operational.
- Changes to existing Render services must preserve their service identity, repository, branch, environment variables, databases and resource topology. Do not create replacement services merely to work around a missing configuration-update capability.
