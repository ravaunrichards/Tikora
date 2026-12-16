# Tikora asset library

The complete upstream repositories remain available at `reference-sources/Reference` and `reference-sources/Temporary-Reference`; their original files and paths are preserved.

## Collections

| Folder | Purpose | Indexed upstream assets |
|---|---|---:|
| [Artwork](./artwork/README.md) | Standalone visual artwork and graphics. | 162 |
| [Animations](./animations/README.md) | Animated graphics, motion assets and gift animations. No standalone animation media exists in the supplied sources yet. | 0 |
| [Sound](./sound/README.md) | Sound effects, music and audio assets. No standalone audio files exist in the supplied sources yet. | 0 |
| [Gifts](./gifts/README.md) | LIVE gift artwork and gift reference assets. | 1 |
| [Badges](./badges/README.md) | Gifter levels, ranking badges and achievement graphics. | 86 |
| [Avatars](./avatars/README.md) | Profile pictures and avatar references. | 3 |
| [Stickers](./stickers/README.md) | Sticker and GIF reference artwork. | 0 |
| [Effects](./effects/README.md) | Camera effects, filters and visual treatment references. | 0 |
| [Layouts](./layouts/README.md) | Co-host, multi-guest and LIVE stage layout references. | 29 |
| [League](./league/README.md) | League tiers, progression, fragments and ranking references. | 19 |
| [LIVE](./live/README.md) | LIVE studio, host controls, audio-only LIVE and broadcast references. | 1 |
| [Product Screens](./product/README.md) | Product walkthrough screenshots and UI references. | 1368 |

Do not add fake or placeholder media. Empty folders are documented until real source files are supplied.

To add an asset, use a descriptive unique filename and add a manifest entry with its collection, source repository, original source category, source path, display name, media type and attribution URL. Validate with `npm run check:references` and `npm run build`.
