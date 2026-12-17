# Tikora permanent reference connections

## Runtime architecture

The Tikora production app reads one static catalogue: `public/reference-manifest.json`. The catalogue is generated from files that are physically present in the permanent master archive and the ten permanent feature-reference repositories. Every entry identifies its permanent repository, path, raw asset URL and GitHub file URL. The Reference Vault renders images as images and provides direct file links for documents and source references.

The app does not request a second intake manifest, does not use a temporary repository as an asset host, and does not require Git submodules. Temporary intake repositories are not runtime dependencies. Historical intake source names, source hashes and duplicate decisions remain in the master archive's provenance records only.

## Permanent repositories

| Repository | Purpose |
| --- | --- |
| [Tikora-References](https://github.com/ravaunrichards/Tikora-References) | Master archive, repository directory, inventories, routing records and audit history |
| [Tikora-CoHost-References](https://github.com/ravaunrichards/Tikora-CoHost-References) | Simultaneous on-screen hosts, host roles and team compositions |
| [Tikora-Multi-Guest-References](https://github.com/ravaunrichards/Tikora-Multi-Guest-References) | Guest invitations, participant layouts and publishing controls |
| [Tikora-Live-Streaming-References](https://github.com/ravaunrichards/Tikora-Live-Streaming-References) | LIVE broadcasting, audio/video studio and playback |
| [Tikora-Messaging-References](https://github.com/ravaunrichards/Tikora-Messaging-References) | Inbox, chat, direct messages, calls and notifications |
| [Tikora-Authentication-References](https://github.com/ravaunrichards/Tikora-Authentication-References) | Identity, sign-in, sessions and account recovery |
| [Tikora-Database-References](https://github.com/ravaunrichards/Tikora-Database-References) | Database schemas, migrations, SQL and RLS |
| [Tikora-API-References](https://github.com/ravaunrichards/Tikora-API-References) | API contracts, SDKs and integration examples |
| [Tikora-Security-References](https://github.com/ravaunrichards/Tikora-Security-References) | Security, privacy, moderation and permissions |
| [Tikora-UI-UX-References](https://github.com/ravaunrichards/Tikora-UI-UX-References) | Visual captures, layouts, profiles, badges and design references |
| [Tikora-Infrastructure-References](https://github.com/ravaunrichards/Tikora-Infrastructure-References) | CI/CD, builds, releases and deployment material |

Co-Host and Multi-Guest are intentionally separate repositories and remain separate capabilities.

## Catalogue snapshot

The generated production catalogue contains 1,628 files from the eleven permanent repositories: 1,495 image files and 133 documents/source files. It is deduplicated by permanent repository and file path, so the number is a count of files in permanent repositories, not the number of historical source paths.

The Infrastructure repository currently contains its repository metadata and source manifest but no standalone reference files. Its repository card still links directly to the permanent repository so new material can be added there without changing the app's source architecture.

## Unavailable legacy material

The former `Reference` upstream currently returns GitHub 404. Of its 519 historical image records, 438 have verified copies in the permanent UI/UX repository and are included through those permanent paths. The remaining 81 have no verified binary in the accessible permanent repository trees. They are not advertised as working URLs in the production catalogue; their original source identity remains documented in the master archive. Restoring the original upstream or providing those exact missing files is required to recover them.

## Render deployment

The Render static site is connected to `ravaunrichards/Tikora`, branch `main`, with build command `npm ci && npm run build` and publish directory `dist`. The public manifest is copied into `dist/reference-manifest.json` by Vite. After changes are merged to `main`, Render's configured commit auto-deploy publishes the updated app and catalogue together.

The reference checks validate the schema, all eleven repository entries, every permanent asset URL, repository counts, the absence of the temporary runtime manifest, and the separate Co-Host/Multi-Guest collections.
