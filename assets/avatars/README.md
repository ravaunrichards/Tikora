# Avatars

Default avatar illustrations and non-user-specific avatar placeholders. User-uploaded profile photos belong in private object storage.

## Asset requirements

- Use original project artwork or assets with documented redistribution and commercial-use rights.
- Record each publishable file in `assets/catalog.json` with a unique ID, relative path, media type, status, provenance, license, and tags.
- Do not commit private user uploads, credentials, or unlicensed third-party media.
- Run `npm run check --prefix assets` from the repository root after adding catalog entries.
