# Complete reference inventory

## Active Reference Vault inventory

- Permanent Reference product walkthrough: 519 images.
- Assets migrated from the original temporary intake collection: 1,035 files, now served from permanent category repositories.
- Total active Reference Vault inventory: **1,554 assets**.
- The active manifest contains no Temporary-Reference asset URLs.
- Binary assets load on demand from permanent repositories rather than being copied into Tikora's Git history.

## Additional temporary-source deduplication

A second temporary intake repository contained 520 images and one website-link text file:

- 519 images were exact Git blob duplicates of the 519 assets already in the permanent Reference repository.
- 1 image was an exact Git blob duplicate of an existing asset in Tikora-Live-Streaming-References.
- The 520 redundant copies were removed after verification; no unique image was lost.
- The website links were archived in the permanent master repository at REFERENCE-WEBSITES.md.
- See the 520-file duplicate disposition manifest in the permanent master repository.

## How Tikora uses the library

`public/reference-manifest.json` stores the asset source, original relative path, category, size, permanent repository and permanent path. Creator Studio → Reference Vault supports source filtering, collection filtering, search and original-folder browsing. Thumbnails load on demand from the permanent asset URLs.

The permanent master `Tikora-References` archive and all category repositories are independent GitHub repositories. The Tikora production repository does not mount them as Git submodules. `public/reference-manifest.json` stores asset metadata and external URLs; the app loads the assets directly from their permanent sources. No submodule setup or reference-file download is required for the Reference Vault. See [REFERENCE_SOURCES.md](REFERENCE_SOURCES.md) for direct links to every permanent repository and preserved source archive.

Temporary intake repositories are preserved only for archival provenance; none is an active asset URL source or runtime dependency.

## Permanent source directory

- https://github.com/ravaunrichards/Tikora-References
- https://github.com/ravaunrichards/Reference
- https://github.com/ravaunrichards/Tikora-UI-UX-References
- https://github.com/ravaunrichards/Tikora-CoHost-References
- https://github.com/ravaunrichards/Tikora-Multi-Guest-References
- https://github.com/ravaunrichards/Tikora-Live-Streaming-References
- Additional category repositories are listed in the master INDEX.

## Gift-list catalogue snapshot

The permanent Reference source's website list is archived in the master repository. Tikora's dated **1,687-entry gift reference snapshot** is indexed in [`ravaunrichards/Tiktok_Assets`](https://github.com/ravaunrichards/Tiktok_Assets); the app-compatible projection remains in `src/gift-catalog.ts` and `supabase/migrations/013_live_gift_reference_catalogue.sql` to preserve runtime and database connections. This is separate from the 1,554 visual assets counted above.

Each record stores the source name, coin price, image URL and gift detail-page URL. Artwork loads on demand from the source CDN rather than being bulk-downloaded into Tikora. See GIFT_CATALOGUE.md.
