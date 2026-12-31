# Tikora LIVE gift catalogue

## Snapshot

- **Entries:** 1,687 unique gifts.
- **Captured:** 2026-12-14.
- **Primary catalogue source:** [Livecade TikTok gift list](https://livecade.io/tiktok-gift-list/), linked in [Reference/reference websites.txt](https://github.com/ravaunrichards/Reference/blob/main/reference%20websites.txt).
- **Additional comparison source:** [StreamDPS gifts by country](https://streamdps.com/tiktok-widgets/gifts/), with country-specific lists (Jamaica is not currently listed as a selectable country).
- **Official product guidance:** [TikTok Gifts help](https://support.tiktok.com/en/live-gifts-wallet/gifts/gifts).
- **Reference asset repository:** [`ravaunrichards/Tiktok_Assets`](https://github.com/ravaunrichards/Tiktok_Assets), including the consolidated 1,687-entry reference index with source-hosted image URLs.
- **Runtime application files:** `src/gift-catalog.ts` (intentionally retained as the app compatibility adapter) and `supabase/migrations/013_live_gift_reference_catalogue.sql`.

## Included data and app behaviour

Each gift includes its source name, coin price, one of six price bands, a remote artwork URL and a gift detail-page URL. The LIVE tray supports name/price search, category filters, favourites, quantity selection and incremental rendering. Authenticated reads use ordered Supabase pagination in batches of 500. The same catalogue is reused by Video Gifts; a second catalogue or wallet is not created.

The 1,687 records have unique IDs and unique name/coin-price pairs in this snapshot. The repository regression check validates every record's name, positive integer coin value, price band, tier, artwork URL and source detail URL. Run it with `npm run check:gift-catalogue`; CI runs it on every push and pull request.

## Source comparison and regional pricing

StreamDPS provides an all-country listing and selectable country-specific lists, so its contents can differ by country and can include repeated names at different coin values. Its current country selector does not list Jamaica. It is useful as a comparison source, not a universal or official API. The StreamDPS page is paginated; do not treat a single page or the all-country view as a complete Jamaica catalogue. TikTok's own help guidance says the coin amount required for a gift is displayed below that gift in TikTok; the current in-app LIVE tray is the final check for a viewer's region and account.

This catalogue remains a dated third-party snapshot. Do not silently overwrite it with prices from another region or merge different gifts solely because their display names match. A future refresh should retain region, capture date, original gift identity and source provenance for every entry.

## Artwork and usage limits

Artwork is referenced through the Livecade source CDN and loaded on demand; the repository does not bulk-copy third-party gift artwork into Tikora's own asset store. StreamDPS image links are hosted on its CDN, and the reference page does not itself establish redistribution rights. Do not download or rehost either provider's complete artwork set without an explicit licence or permission. TikTok gift artwork may also be protected intellectual property. Do not mirror, rehost, bundle or commercially redistribute those images unless Tikora has documented permission or a suitable licence. If permission is unavailable, keep source links for internal comparison and use original Tikora artwork for production.

The source pages do not provide authorized animation or sound files for every gift. Tikora therefore keeps its existing synthesized sound cues and generic animation fallback.

## Coin and payout limits

Coin values are Tikora coin prices only. Approximate USD estimates from third-party price guides are not imported or treated as cash value. This catalogue does not enable coin top-ups, creator revenue share, cash conversion, refunds or payouts.


## Original TIKORA identity and interactive 3D previews

The runtime catalogue now uses original TIKORA display names and does not expose the historical reference artwork or source URLs. Stable gift IDs, the existing coin-cost values, tiers, activation state and order remain compatibility data. Migration `253_TIKORA_Original_Gift_Catalogue_Branding.sql` snapshots previous display/media metadata in a service-role-only backup table before changing the runtime display metadata. The migration has been verified in the disposable CI database; do not infer that it has been applied to production.

TIKORA's browser app includes a lazy-loaded interactive GLB viewer for published `3d` gift assets and the gift-detail prototype preview. The viewer is pinned to model-viewer 4.4.0 and provides camera controls, reduced-motion-aware rotation, a poster fallback and a visible error state. A direct HTTPS `.glb` URL is required for a model. The Gift Animation Studio preview uses the same rendering path.

**Prototype limitation:** the original assets repository currently contains five LIVE gift GLB prototypes. The catalogue's deterministic mapping selects one of these five models for concept previews; it does not mean each of the 1,687 gift IDs has a unique model. The 50 gifter badges and ranking ribbons remain original SVG artwork; the one existing GLB badge in the assets repository is also a prototype. Do not label these as approved production 3D assets. Every production asset still requires its own art direction, editable source, exports, provenance, animation/audio where applicable, visual review, accessibility and device-performance QA, and integration approval.

The viewer library is fetched at runtime from Google's hosted library CDN. If that external library, a GLB URL, or the network is unavailable, the viewer presents its poster artwork or a fallback status. This is an optional rendering dependency, not a substitute for approved, locally governed production asset delivery.
