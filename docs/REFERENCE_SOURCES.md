# Permanent reference source repositories

Tikora uses one unified permanent reference ecosystem:

- Production app: https://github.com/ravaunrichards/Tikora
- Permanent master directory, manifests and original source pins: https://github.com/ravaunrichards/Tikora-References
- Permanent feature-specific collections: the category repositories listed in the master INDEX.

## How references are resolved

- `Tikora References` is the app's Git submodule pointing to the permanent `Tikora-References` master repository.
- `public/reference-manifest.json` indexes 1,554 assets. Its 519 original Reference images continue to resolve from the permanent Reference source. The other 1,035 entries now resolve directly from their canonical permanent category repositories.
- The manifest keeps `originalSource` and `originalPath` for provenance, and `permanentRepository` and `permanentPath` for the actual asset location.
- The manifest has zero active asset URLs pointing to either temporary intake repository.
- The 520-image secondary temporary collection was SHA-verified against existing permanent sources: 519 exact duplicates of Reference and one exact duplicate of the Live Streaming collection. Redundant copies were removed rather than stored twice.

## Initialize permanent source collections

```bash
git submodule update --init --depth 1 -- 'Tikora References'
git -C 'Tikora References' submodule update --init --depth 1 -- Reference
```

This initializes the permanent master reference repository and its preserved upstream source pins. It does not initialize or depend on any temporary repository.

## Reference Vault behavior

- Creator Studio → Reference Vault reads the checked-in manifest.
- Source filtering uses permanent category repository names.
- Folder browsing retains original source paths for useful context.
- Thumbnails load lazily from the permanent destination URLs in the manifest.
- The master CATEGORY-ROUTING-MANIFEST.csv records the 1,035-file original migration; the secondary deduplication manifest records the 520 exact duplicate dispositions.

Temporary repositories were intake-only. Do not add them as submodules, runtime dependencies, asset URL sources or permanent references.
