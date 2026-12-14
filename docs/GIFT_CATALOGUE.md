# Tikora LIVE gift catalogue

## Snapshot

- **Entries:** 1,687 unique gifts.
- **Captured:** 2026-12-14.
- **Source page:** [Livecade gift list](https://livecade.io/tiktok-gift-list/), linked in [Reference/reference websites.txt](https://github.com/ravaunrichards/Reference/blob/main/reference%20websites.txt).
- **Repository files:** `src/gift-catalog.ts` and `supabase/migrations/012_live_gift_reference_catalogue.sql`.

## Included data and app behaviour

Each gift includes its source name, coin price, one of six price bands, remote image URL and gift detail-page URL. The LIVE tray supports name/price search, category filters, favourites, quantity selection and incremental rendering. Authenticated reads use ordered Supabase pagination in batches of 500.

The migration adds source provenance and deactivates starter rows instead of deleting them, preserving historical gift-event references.

## Important limits

This is a dated third-party snapshot, not an official/live TikTok API. Artwork remains hosted by the source provider; verify licensing before commercial redistribution or copying it into another CDN. The source page does not provide authorized animation or sound files for every gift, so Tikora uses the existing synthesized sound cues and a generic animation fallback.

Coin values are Tikora coin prices only. Approximate USD estimates are not imported or treated as cash value. The migration does not enable coin top-ups, creator revenue share, cash conversion, refunds or payouts.
