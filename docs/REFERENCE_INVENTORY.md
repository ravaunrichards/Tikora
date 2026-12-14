# Complete reference inventory

- Permanent Reference repository: 519 images, 127.1 MB.
- Temporary-Reference repository: 1150 files, 393.6 MB.
- Total indexed assets: **1669 files**, 520.7 MB.

## Inventory by collection

- **Temporary screenshot captures:** 1023 files
- **Permanent product walkthrough:** 519 files
- **Gifter level badge assets:** 52 files
- **League and rankings:** 19 files
- **Host and participant layouts:** 18 files
- **Co-host and battle references:** 11 files
- **Daily ranking badges:** 8 files
- **Gifter level ranges:** 6 files
- **Gifter badges and progression:** 6 files
- **Profile and avatar assets:** 3 files
- **Gifter rewards:** 2 files
- **Virtual gifts:** 1 files
- **Audio-only LIVE:** 1 files

## How Tikora uses the library

`public/reference-manifest.json` indexes every source file with its original repository, path, category, size, and original GitHub/raw URLs. Creator Studio → Reference Vault provides source filtering, collection filtering and search; thumbnails load on demand from the original repositories.

The two source repositories remain separate and unchanged. Their binaries are not duplicated in Tikora's Git history, avoiding a roughly 520 MB binary import while keeping every source asset accessible.

## Source repositories

- https://github.com/ravaunrichards/Reference
- https://github.com/ravaunrichards/Temporary-Reference

## Gift-list catalogue snapshot

The Reference repository's `reference websites.txt` links to [Livecade's gift-list page](https://livecade.io/tiktok-gift-list/). Tikora includes a dated **1,687-entry gift catalogue snapshot** in `src/gift-catalog.ts` and `supabase/migrations/012_live_gift_reference_catalogue.sql`. This is separate from the 1,669 visual assets counted above.

Each record stores the source name, coin price, image URL and gift detail-page URL. Artwork loads on demand from the source CDN rather than being bulk-downloaded into Tikora. See [GIFT_CATALOGUE.md](GIFT_CATALOGUE.md).
