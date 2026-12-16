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


## Imported production artwork

This collection now includes 24 standalone assets selected from the supplied Temporary-Reference repository:

- 9 LIVE layout diagrams: fixed/fluid grid, fixed/fluid panel, full screen, two roundtable variants, side-by-side and spotlight.
- 1 Enigma avatar image.
- 11 gifter badge/progression sheets.
- 1 gifter rewards artwork sheet.

Each imported file is recorded in `manifest.json` with its exact original repository path, collection, display name and source URL. The 50 individually supplied level badges remain in the separate build-generated `public/assets/reference-selected/gifter-levels/` collection; they are not duplicated here.

The original Reference and Temporary-Reference repositories remain intact as pinned submodules and remain fully searchable in Reference Vault. Screenshot walkthroughs are retained as references, not treated as production UI assets. The supplied sources contain no standalone sound or animation files, so those categories remain empty rather than filled with screenshots or fabricated media.
