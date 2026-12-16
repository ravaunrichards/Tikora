# Permanent reference source repositories

## Separation architecture

The Tikora application repository does **not** contain, mount, vendor, or check out reference files. Reference assets and archival files remain in their independent GitHub repositories.

The in-repository reference indexes are `public/reference-manifest.json` and `public/reference-intake-manifest.json`. The intake index retains the original temporary-source URLs strictly for provenance, together with the verified permanent destination repository/path and duplicate mapping. Creator Studio → Reference Vault resolves every intake preview and GitHub link to that permanent destination; exact duplicates reuse the canonical first-source destination rather than a stale or non-existent duplicate path. Original intake links remain separately available for provenance. The Tikora main repository therefore needs no reference submodule, binary reference directory, or submodule initialization command.

## Production application

- [Tikora production repository](https://github.com/ravaunrichards/Tikora)

## Permanent master archive and original source

- [Tikora-References](https://github.com/ravaunrichards/Tikora-References) — permanent master archive, source pins, inventories, routing manifests, deduplication records, and audit history.
- [Reference](https://github.com/ravaunrichards/Reference) — original permanent product-walkthrough and visual reference collection.

## Feature-specific reference repositories

| Repository | Reference scope |
| --- | --- |
| [Tikora-API-References](https://github.com/ravaunrichards/Tikora-API-References) | API contracts, SDKs, integrations, endpoints, and webhooks |
| [Tikora-Authentication-References](https://github.com/ravaunrichards/Tikora-Authentication-References) | Authentication, identity, sessions, sign-in, and account recovery |
| [Tikora-CoHost-References](https://github.com/ravaunrichards/Tikora-CoHost-References) | Multiple simultaneous hosts, host roles, compositions, and host-versus-host layouts |
| [Tikora-Database-References](https://github.com/ravaunrichards/Tikora-Database-References) | Database schemas, migrations, SQL, RLS, indexes, and data lifecycle |
| [Tikora-Infrastructure-References](https://github.com/ravaunrichards/Tikora-Infrastructure-References) | Infrastructure, CI/CD, builds, releases, and configuration |
| [Tikora-Live-Streaming-References](https://github.com/ravaunrichards/Tikora-Live-Streaming-References) | LIVE lifecycle, audio/video broadcast, studio, reliability, upload, and playback |
| [Tikora-Messaging-References](https://github.com/ravaunrichards/Tikora-Messaging-References) | Inbox, direct messaging, chat, calls, and notifications |
| [Tikora-Multi-Guest-References](https://github.com/ravaunrichards/Tikora-Multi-Guest-References) | Multi-Guest invitations, participant roster, capacity, join/leave, and guest publishing |
| [Tikora-Security-References](https://github.com/ravaunrichards/Tikora-Security-References) | Security, privacy, moderation, permissions, and abuse prevention |
| [Tikora-UI-UX-References](https://github.com/ravaunrichards/Tikora-UI-UX-References) | UI/UX, visual references, layouts, profiles, badges, design systems, and accessibility |

**Co-Host and Multi-Guest remain separate capabilities and separate repositories.** Co-Host is for simultaneous on-screen hosts; Multi-Guest is for guest invitations and participant management.

## Supplemental source repositories

- [Creator-Hub-Live-CHL](https://github.com/ravaunrichards/Creator-Hub-Live-CHL) — supplemental LIVE, LiveKit, guest, UI, database, and QA source.
- [streambay-video-platform](https://github.com/ravaunrichards/streambay-video-platform) — supplemental video upload, playback, and creator-channel source.

## Temporary intake archives — provenance only

- [Temporary-References-1](https://github.com/ravaunrichards/Temporary-References-1)
- [Temporary-References-2](https://github.com/ravaunrichards/Temporary-References-2)

These repositories are source-history/intake archives, not Tikora runtime dependencies or active Reference Vault asset sources. Their file-level mappings, hashes, deduplication decisions, and permanent destinations are retained in the independent master and category reference repositories.

## Verified active Reference Vault manifest

Verified on 16 December 2026 from `public/reference-manifest.json`:

| External asset repository | Indexed assets |
| --- | ---: |
| [Reference](https://github.com/ravaunrichards/Reference) | 519 |
| [Tikora-UI-UX-References](https://github.com/ravaunrichards/Tikora-UI-UX-References) | 1,014 |
| [Tikora-CoHost-References](https://github.com/ravaunrichards/Tikora-CoHost-References) | 11 |
| [Tikora-Multi-Guest-References](https://github.com/ravaunrichards/Tikora-Multi-Guest-References) | 9 |
| [Tikora-Live-Streaming-References](https://github.com/ravaunrichards/Tikora-Live-Streaming-References) | 1 |
| **Total** | **1,554** |

The 1,554 permanent/category manifest assets use permanent GitHub raw-content URLs. The additional 1,531 intake records retain their source URLs for audit provenance, while the Reference Vault computes active raw-content and GitHub links from each record's permanent destination. Duplicate records resolve through their `duplicateOf` mapping to the canonical first-source file. Active Reference Vault links therefore do not depend on Temporary-References repositories. The full file-level inventory and provenance records remain in the permanent master/category repositories.

## Operating rule

Keep reference binaries, screenshots, source collections, and archive files in the independent repositories listed above. Keep only application code, the manifest metadata, and links in the Tikora production repository. Do not add the reference repositories as Git submodules or copy their files into the Tikora working tree.
