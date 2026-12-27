# TIKORA Original Assets Library

**Status:** Foundation and production specification — original rendered/model/audio assets are not yet complete or approved.

This library is the canonical home for newly authored TIKORA-owned assets. It uses the exact TIKORA brand source and design language, and maps each source reference to a separately switchable TIKORA-original counterpart. Reference media is evidence for research only; it is never silently promoted into production.

## Asset principles

- Original TIKORA artwork, names, geometry, animation, sound and presentation.
- Premium photorealistic / physically based 3D where the asset benefits from 3D; clean vector and raster art where that is the correct format.
- Preserve the exact approved TIKORA logo and symbol from `TIKORA_SOCIAL_PLATFORM_BRAND_KIT`; do not redraw or modify them.
- Every asset has a stable kebab-case ID, provenance, rights status, variant relationship, quality status, dimensions, format, runtime budget and fallback.
- Keep original authoring sources separate from optimized runtime exports and previews.
- Never mark a placeholder, prompt, reference link or generated draft as a finished production asset.
- Third-party references remain source-linked and rights-restricted. No TikTok animation/video/audio/logo files are bundled as TIKORA production assets.
- Integrate through existing TIKORA accounts, Supabase, storage and application infrastructure. Do not create a parallel identity or asset database.

## Collection map

| Collection | Contents | Canonical owner |
|---|---|---|
| brand | Approved logo references, brand tokens, approved lockups | Brand kit |
| live-gifts | Gift objects, hero reveals, tiers, combo and battle effects | This library |
| live-effects | LIVE overlays, transitions, celebration, reactions, event FX | This library |
| profile-creator | Avatars, frames, profile decorations, creator identity accents | This library |
| badges-achievements | Verification, creator levels, ranks, achievements, fan badges | This library |
| social-reactions | Likes, comments, stickers, emoji-like original reactions | This library |
| live-ui-overlays | LIVE labels, goals, rankings, top-gifter, participant overlays | This library |
| gamewave | Gaming-mode objects, controller and game broadcast effects | GameWave asset family |
| meetwave | Meeting backgrounds, room effects and participant indicators | MeetWave asset family |
| academy | Learning, course, lesson and achievement visuals | Academy asset family |
| commerce-wallet | Coin, wallet, recharge and purchase UI artwork | TIKORA commerce |
| system-ui-icons | Shared 3D icons and interface states | Premium 3D icon library |
| themes | Theme-specific emblems, materials, scene objects | Tikora Themes |
| wallpapers | Device and in-app wallpaper art | Tikora Wallpaper |
| audio | Original system, notification, gift and ringtone sounds | Existing dedicated audio repositories |
| characters | Original character identities, poses, expressions and 3D models | TIKORA Characters |
| vehicles-worlds | Licensed/original vehicle and environment assets | Original asset pipeline; source models rights-reviewed |

Wallpaper, theme, sound, ringtone, icon and character repositories remain their domain sources of truth. This library indexes and links them rather than making uncontrolled duplicate copies.

## Asset lifecycle

`planned → concept → draft → review → approved → optimized → integrated`

Only `approved` and `integrated` assets may be selected for production. Variant selection is explicit and auditable. A missing or invalid variant falls back to the approved TIKORA original, never to an unlicensed reference file.

## Key documents

- `docs/ASSET_TAXONOMY.md`
- `docs/ART_DIRECTION_AND_QUALITY_STANDARD.md`
- `docs/VARIANT_SWITCHING_AND_PROVENANCE.md`
- TikTok product research and rights boundaries: [Tiktok_Assets/docs/TIKTOK_RESEARCH_AND_REFERENCE_BOUNDARIES.md](https://github.com/ravaunrichards/Tiktok_Assets/blob/main/docs/TIKTOK_RESEARCH_AND_REFERENCE_BOUNDARIES.md)
- `catalog/ASSET_CATALOG.json`
- TikTok reference crosswalk: [Tiktok_Assets/catalog/REFERENCE_TWIN_MAP.json](https://github.com/ravaunrichards/Tiktok_Assets/blob/main/catalog/REFERENCE_TWIN_MAP.json)

## External reference ownership

TikTok-specific feature research, reference-gift metadata, provider-hosted media URLs and the reference crosswalk are now maintained in [`ravaunrichards/Tiktok_Assets`](https://github.com/ravaunrichards/Tiktok_Assets). The former local paths are retained as small navigation pointers; TIKORA-original assets and their production specifications remain owned by this library. The application runtime catalogue remains in the main TIKORA repository to preserve existing imports and CI contracts.

## External reference ownership

TikTok-specific feature research, reference-gift metadata, provider-hosted media URLs and the reference crosswalk are now maintained in [`ravaunrichards/Tiktok_Assets`](https://github.com/ravaunrichards/Tiktok_Assets). The former local paths are retained as small navigation pointers; TIKORA-original assets and their production specifications remain owned by this library. The application runtime catalogue remains in the main TIKORA repository to preserve existing imports and CI contracts.

## Scope note

The current commit establishes the library architecture, verified source mapping and quality gates. It does **not** claim that all planned 3D models, animation clips, audio masters, textures or export packs have been produced.