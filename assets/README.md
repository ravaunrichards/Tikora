# TIKORA Asset Library

This directory is the source-controlled home for original TIKORA visual, audio, and creator-facing assets. Binary files must be original, commissioned, or accompanied by documented redistribution rights. Do not copy TikTok branding, proprietary sounds, creator content, or third-party artwork without permission.

## Structure

- `branding/` — TIKORA brand identity, logos, and typography references.
- `icons/` — interface and feature icons.
- `images/` — product illustrations and approved static imagery.
- `avatars/` — default avatar artwork and avatar placeholders.
- `animations/` — motion assets, including `cohost/`, `gifts/`, `live/`, and `transitions/`.
- `arts/` and `badges/` — creator, gift, LIVE, and subscriber artwork.
- `effects/` and `filters/` — effect and filter preview resources; executable effect implementations belong in application code.
- `sounds/` — original sound effects and voice assets. Music requires explicit rights and provenance.
- `stickers/` — chat stickers and emoji artwork.
- `video-templates/` — creator and shop video-template previews and metadata.
- `fonts/` and `branding/fonts/` — fonts with documented licenses.
- `catalog.json` — machine-readable inventory.
- `manifest.schema.json` — JSON Schema for catalog entries.
- `tools/validate-assets.mjs` — local catalog and file validation.

## Add an asset

1. Put the file in the matching category folder.
2. Add a catalog entry with a unique ID, relative path, media type, dimensions or duration where applicable, provenance, license, and intended use.
3. Run `npm run check --prefix assets` from the repository root.
4. Confirm the file is safe to publish and contains no secrets, personal data, or unlicensed material.

Catalog paths are relative to this directory. The validator rejects paths that escape the asset root, missing files, duplicate IDs, unsupported status values, and entries without provenance or license metadata.

## Delivery rules

- Keep source assets separate from generated build output and user-uploaded content.
- User uploads belong in private object storage, not Git.
- Use responsive, optimized formats for production delivery; retain editable source files where appropriate.
- Never store credentials, private user media, or copyrighted platform assets here.
- Do not describe a catalog entry as production-ready until the referenced file exists and has been reviewed.
