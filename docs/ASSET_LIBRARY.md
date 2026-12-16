# Tikora asset library and reference taxonomy

The Reference Vault exposes explicit collections for Artwork, Animations, Sound, Gifts, Badges, Avatars, Stickers, Effects, Layouts, League, LIVE and Product Screens. Each upstream file has a collection ID while its original source category, repository and path remain intact in `public/reference-manifest.json`.

The app-owned folders live under `public/assets/library/`. Folders with no real source media are deliberately empty and marked `needs-assets` in the manifest. The supplied upstream repositories contain no standalone audio or animation media files, so Sound and Animations are visible but not falsely populated. Audio-only LIVE screenshots remain in LIVE; they are not audio files.

Collection buttons filter indexed references without moving or duplicating upstream files. Add real assets only with clear filenames, original attribution, media type and manifest entries. Validate with `npm run check:references` and `npm run build`.
