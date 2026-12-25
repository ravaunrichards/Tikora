# TIKORA Universal Storage Library

This folder documents the product's managed-file taxonomy and repository-owned metadata only. It is **not** the location for user uploads, private documents, personal photos, music or videos. User-owned files belong in authenticated private Supabase Storage with per-user RLS and metadata records.

## Libraries

- `documents/`: PDFs, office documents, text, markdown, spreadsheets and presentations.
- `downloads/`: user downloads, installers and packages (quarantine unknown/executable types).
- `music/`: MP3, WAV, OGG, FLAC, M4A and AAC.
- `pictures/`: JPG, JPEG, PNG, WEBP, GIF, HEIC (where supported), sanitized SVG.
- `videos/`: MP4, MOV, WEBM and supported video containers.
- `archives/`: ZIP, 7Z, TAR and GZ.
- `other-files/`: unsupported or unclassified uploads; quarantine, never execute.

Each library may organize by MIME family, year/month, owner, project and user-defined folders. See [the universal identity and media library architecture](../docs/UNIVERSAL_IDENTITY_AND_PREMIUM_EXPERIENCE.md) for the security, metadata, thumbnail, retention and release requirements.

## Naming and ordering

- Preserve the original filename in metadata.
- Generate a stable opaque file ID; do not use user-provided filenames as object identity.
- Normalize display names safely, preserve extensions and prevent path traversal.
- Sort by name, type, size, date created, date modified and folder.
- Store checksums and detected MIME values; do not trust extensions alone.
