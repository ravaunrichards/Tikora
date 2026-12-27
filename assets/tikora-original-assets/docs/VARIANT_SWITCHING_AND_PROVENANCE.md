# Variant Switching and Provenance

## Two distinct variant classes

1. `tikora-original`: original TIKORA-owned art and sound; the only default production variant.
2. `reference-study`: source links, screenshots or clips retained only for internal comparison and lawful review. This is not a production bundle and may be unavailable where redistribution is not authorized.

A third-party file is not made safe for production merely by placing it in a twin folder. A production-ready alternate requires documented written permission or a license that covers modification, distribution, territory, platform and commercial use.

## Selection contract

The application consumes a stable asset ID and an approved variant key, not a hard-coded filename. Example:

```json
{
  "assetId": "gift-abyssal-sovereign",
  "selectedVariant": "tikora-original",
  "fallbackVariant": "tikora-original",
  "allowedVariants": ["tikora-original"],
  "referenceTwinId": "ref-tiktok-sam-the-whale",
  "rightsStatus": "original-tikora",
  "status": "planned"
}
```

The example is a schema illustration, not an implemented runtime selector.

## Required controls for a future switcher

- Admin-only selection with role-based permission and audit history.
- Explicit per-asset, per-collection and global override scopes.
- Preflight check for file existence, compatibility, license, size and status.
- Preview before activation.
- Rollback to the last approved TIKORA-original variant.
- Cache/version invalidation and CDN-safe immutable asset versions.
- No end-user switch to reference-study files.
- No reference variant may be deployed if its rights state is unknown, restricted or expired.

## Provenance record

Every record must preserve source repository, source branch/commit, original path, source URL, capture date, source author/provider when known, original rights status, transformation notes, generated prompt/version when applicable, authoring source, checksum and approval evidence.

## Reference handling

Reference files remain in their source repositories. This library links to them and stores analysis notes; it does not make a second uncontrolled copy. The supplied five MP4s are visual research examples, not official TIKORA assets. Their filenames and source paths are recorded in the twin map only.