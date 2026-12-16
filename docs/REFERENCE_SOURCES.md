# Permanent reference source repositories

## Separation architecture

The Tikora application repository does **not** contain, mount, vendor, or check out reference files. Reference assets and archival files remain in their independent GitHub repositories.

The only in-repository reference index is `public/reference-manifest.json`. It contains asset metadata, original-source provenance, and external GitHub raw URLs. Creator Studio → Reference Vault reads this manifest and loads images on demand from their permanent external repositories. The Tikora main repository therefore needs no reference submodule, binary reference directory, or submodule initialization command.

## Production application

- [Tikora production repository](https://github.com/ravaunrichards/Tikora)

## Permanent master archive and original source

- [Tikora-References](https://github.com/ravaunrichards/Tikora-References) — permanent master archive, source pins, inventories, routing manifests, deduplication records, and audit history.
- `Reference` — legacy permanent product-walkthrough upstream pinned by `Tikora-References`; GitHub currently returns 404. 438 of its 519 indexed images load from exact permanent category copies; 81 still require the original upstream repository or binaries to be restored.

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

The same permanent-source repair covers the 38 direct feature-artwork references previously embedded in `src/data.ts`: Co-Host, all nine Guest Layouts, League, Video Gifts, gifter artwork and audio-only LIVE now use permanent category URLs or bundled local assets. The Reference Vault now routes all 1,531 additional Temporary-References-1/2 records to verified permanent copies in the category repositories; their original intake URLs, source commits, blob SHAs and source paths remain preserved as provenance. Of the 519 images originally indexed from the `Reference` upstream, 438 have exact-blob copies in permanent Tikora category repositories and now load from those copies. The remaining 81 have no matching binary in the currently accessible permanent trees because the `ravaunrichards/Reference` submodule upstream currently returns GitHub 404; those records remain visible and explicitly marked as awaiting upstream restoration rather than silently presented as working images. The full file-level inventory and provenance records remain in the permanent master/category repositories.

## Operating rule

Keep reference binaries, screenshots, source collections, and archive files in the independent repositories listed above. Keep only application code, the manifest metadata, and links in the Tikora production repository. Do not add the reference repositories as Git submodules or copy their files into the Tikora working tree.
