# Complete reference inventory

- Permanent Reference repository: 519 images, 127.1 MB.
- Temporary-Reference repository: 1,035 files, 364.5 MB.
- Total indexed assets: **1,554 files**, 491.7 MB.

## Inventory by collection

- **Temporary screenshot captures:** 933 files
- **Permanent product walkthrough:** 519 files
- **Gifter level badge assets:** 51 files
- **League and rankings:** 19 files
- **Host and participant layouts:** 9 files
- **Co-host and battle references:** 11 files
- **Daily ranking badges:** 8 files
- **Gifter level ranges:** 6 files
- **Gifter badges and progression:** 6 files
- **Profile and avatar assets:** 2 files
- **Gifter rewards:** 2 files
- **Virtual gifts:** 1 files
- **Audio-only LIVE:** 1 files

## How Tikora uses the library

`public/reference-manifest.json` indexes every source file with its original repository, path, category, size, and original GitHub/raw URLs. Creator Studio → Reference Vault provides source filtering, collection filtering and search; thumbnails load on demand from the original repositories.

The two source repositories remain separate; exact duplicate copies have been removed from Temporary-Reference while preserving the permanent Reference collection. Their original file and folder trees are pinned as nested Git submodules inside the `Tikora References` repository, which Tikora mounts as one submodule; initialize them with `git submodule update --init --recursive`. This preserves every source path and folder without copying the roughly 492 MB binary library into Tikora's own Git history. The in-app Reference Vault exposes the same original folder hierarchy through a recursive folder selector and displays each asset's full source path.

## Original folder structure

- `Tikora References/Reference` is a pinned submodule containing the permanent source repository in its original root-level layout, including its `reference websites.txt` notes file.
- `Tikora References/Temporary-Reference` is a pinned submodule containing all 1,035 source files and the complete nested layout: badge folders, crop-reference folders, guest layouts, league, video gifts, audio-only LIVE and avatar folders.
- The source repositories are canonical reference collections. Keep their folder hierarchy and unique assets intact; remove only verified exact duplicates, and update the pinned commit and manifest together after any source change. Update a source pointer only after auditing the newer source commit and rebuilding the manifest if its assets change.

## Source repositories

- https://github.com/ravaunrichards/Reference
- https://github.com/ravaunrichards/Temporary-Reference

## Gift-list catalogue snapshot

The Reference repository's `reference websites.txt` links to [Livecade's gift-list page](https://livecade.io/tiktok-gift-list/). Tikora includes a dated **1,687-entry gift catalogue snapshot** in `src/gift-catalog.ts` and `supabase/migrations/013_live_gift_reference_catalogue.sql`. This is separate from the 1,554 visual assets counted above.

Each record stores the source name, coin price, image URL and gift detail-page URL. Artwork loads on demand from the source CDN rather than being bulk-downloaded into Tikora. See [GIFT_CATALOGUE.md](GIFT_CATALOGUE.md).
