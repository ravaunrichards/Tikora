# TIKORA Real-World Functionality, Device Resource Integration & Zero-Dead-Feature Standard

**Policy status:** Mandatory engineering and release-acceptance requirement  
**Applies to:** Every existing and future TIKORA repository, application, website, module, workspace, API, worker and service.

## Governing rule

TIKORA must be usable, not merely visible. A feature is complete only when its intended user workflow is implemented, connected to the real services and data it needs, tested end-to-end, and supported by current evidence. A page rendering, a successful build, a passing migration, an API endpoint existing, or a successful deployment is not proof that the user workflow works.

This standard is additive: preserve working behavior, data, APIs, credentials, provider configuration, migrations, service ownership and deployment topology. Do not rebuild working systems or introduce duplicate services merely to satisfy this policy.

## 1. No dead or deceptive functionality

Every visible button, menu, icon, link, setting, form, search field, dashboard, notification, progress indicator, upload, download and workspace entry must perform its stated action.

- Controls must invoke their real intended operation and expose the outcome.
- Settings must persist and take effect after reload or a new session where appropriate.
- Forms must validate, submit to the real backend and display the actual response.
- Search and filters must query the actual permitted data source.
- Dashboards and analytics must use real database/service data, with source and freshness where appropriate.
- Notifications must be caused by real events and respect user preferences and permissions.
- Uploads and downloads must transfer actual files and report failures.
- Navigation must lead to the actual destination; unsupported controls must not masquerade as active.
- Progress, success and error states must be tied to the real operation, never timer-based or fabricated.

If a capability is not implemented, configured, available or supported on the current platform, label it accurately and explain the limitation. Do not ship a decorative control that implies otherwise.

## 2. Device resource integration

Use device capabilities only where the operating system, browser, hardware and application runtime expose them and the user has granted the required permission.

| Capability | Required behavior where supported |
|---|---|
| Camera and microphone | Permission-aware capture, recording, photography, voice communication and LIVE media |
| Files and storage | User-authorized file selection, import, export, upload, download and management |
| Screen/application capture | Platform-approved screen sharing, recording, gameplay capture and broadcasting |
| Notifications/background work | Real push notifications, synchronization and background work within OS restrictions |
| CPU/GPU/media hardware | Use available hardware acceleration and codecs; provide graceful fallback |
| Connectivity/peripherals | Use supported network, Bluetooth, USB and controller APIs with explicit permissions and capability checks |

Never claim access to an API or resource the platform does not expose. Handle denied, revoked, unavailable and unsupported permissions gracefully. Do not bypass OS security boundaries or imply unrestricted background execution.

## 3. Workspace acceptance scope

The following product surfaces require real, independently usable workflows:

| Workspace | Minimum real-world acceptance scope |
|---|---|
| TIKORA | Social networking, profiles, feeds, posts, messaging, notifications and LIVE |
| MeetWave | Authenticated meetings, media publication/subscription, guest admission, controls and recovery |
| GameWave | Playable games, input/controller support where available, multiplayer and broadcasting |
| MixWave | Actual audio playback, mixing, processing, effects and supported device I/O |
| Tikora Academy | Courses, lesson access, progress persistence and learning workflows |
| Tikora Administrator | Authorized administrative reads and writes, auditability and permission enforcement |
| Tikora Network | Actual supported network/device diagnostics and management operations; no false claims of OS/router control |
| Nightstream | Its actual streaming, access-control, media and moderation workflows |

Companion repositories remain independently owned and versioned where they are already separate. The integration layer must connect to the real companion workspace and must not silently substitute a mock or placeholder.

## 4. Truthful operational states

Use explicit, evidence-backed states and distinguish them consistently:

- **Operational:** the relevant workflow has been tested successfully in the stated environment.
- **Connected:** a genuine connection has been established and verified.
- **Processing:** a real operation is currently running.
- **Completed:** the operation returned successful completion.
- **Failed:** the actual operation failed; surface a useful error and recovery path.
- **Unavailable:** the required service/resource is currently unavailable.
- **Not configured:** the integration or required configuration has not been established.

Do not invent users, transactions, revenue, streams, analytics, health checks, deployment states, connection indicators or progress. Empty data must be represented as empty data, not filled with demo values in production.

## 5. Required verification for each feature

The feature owner must define the actual user journey and retain test evidence for the applicable categories:

1. Interface, navigation and interaction.
2. Backend, API and database behavior.
3. Authentication, authorization and tenant/role permissions.
4. Real data retrieval, mutation and persistence.
5. Device capability and permission behavior, where applicable.
6. Real-time communication and synchronization, where applicable.
7. Android and supported browser compatibility.
8. Failure, denial, timeout, reconnect and recovery behavior.
9. End-to-end user acceptance using the actual workflow.

Tests must exercise the real boundary where practical. Mocks may support isolated unit tests, but cannot be the only evidence for an integration or user workflow. Test data must be clearly isolated from production data. Security-sensitive and payment workflows require their own authorization, webhook, idempotency and audit checks.

## 6. Completion and release gates

A feature may be marked **verified** only when every applicable required evidence category is recorded in `quality/functional-acceptance.json` with:
- a specific test or workflow identifier;
- a passing result;
- the exact commit tested; and
- a CI/test-run URL or other inspectable evidence reference.

An explicit not-applicable decision must include a reason and be reviewed; it must not be used to avoid testing a supported capability. A stale result from an earlier commit does not validate a later commit.

The standard validator runs during the root build preflight. The separate release-readiness gate fails while any required workspace remains unaudited, blocked, unavailable, or not configured. Release readiness is not granted by the default static policy check.

## 7. Retrospective and prospective enforcement

- Audit existing repositories, services, workspaces, user journeys and visible controls against this standard.
- Apply the same acceptance criteria to every new feature and module before it is called complete.
- Keep the acceptance ledger current; link evidence to the exact tested commit.
- Add regression coverage for each repaired dead control or broken workflow.
- Re-test after changes to UI, APIs, migrations, auth, permissions, device integrations or deployment configuration.
- Preserve existing working functionality and document any unavoidable platform limitation.
- Report blockers honestly. Do not mark an entire workspace complete because a subset of checks passed.

## 8. Repository implementation notes

This policy does not itself prove that every TIKORA repository already complies. The acceptance ledger starts in an **audit-required** state until real workflows have been inspected and evidenced. Each independently versioned companion repository must adopt this policy or link to this canonical document and maintain its own evidence for its owned workflows.

The standard is considered enforced only when the policy check is present in CI/build preflight, the release gate is used by release workflows, and each workspace's required evidence is complete for the exact release candidate.

## 9. Change control

Any exception must name the affected capability, platform, reason, risk, compensating behavior, owner and review date. An exception cannot convert an unavailable, unimplemented or untested capability into a verified feature.
