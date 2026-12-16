# Reference source repositories

Tikora uses two separate repositories as read-only product and visual references. Both complete repositories are nested as Git submodules inside the separate Tikora-References repository, which is mounted here as one Git submodule so their original file names, folder names, and nested folder hierarchy remain available to developers without copying hundreds of megabytes of binary assets into Tikora's Git history.

## Pinned source folders

| Tikora path | Source repository | Snapshot |
| --- | --- | --- |
| `Tikora References/Reference` | https://github.com/ravaunrichards/Reference | 519 image assets plus the root-level `reference websites.txt` notes file |
| `Tikora References/Temporary-Reference` | https://github.com/ravaunrichards/Temporary-Reference | 1,035 source files in the original nested folder structure |

The Git tree records each submodule's exact source commit. That keeps a Tikora checkout reproducible even if either reference repository later changes.

## Populate the folders after cloning

```bash
git submodule update --init --recursive
```

After that command, the original source layouts are present at `Tikora References/Reference` and `Tikora References/Temporary-Reference`. The source projects are references, not development targets: do not edit, rename, flatten, or delete their contents as part of Tikora work.

## How the product uses the references

- `public/reference-manifest.json` indexes all 1,554 visual assets with their original repository, relative path, category, byte size, and source URLs.
- Creator Studio → Reference Vault supports filtering by source repository, nested source folder, collection, and filename. Selecting a folder includes all assets beneath that folder.
- Each reference card shows its original relative path and links to the original GitHub asset. Thumbnails load lazily from the source repositories.
- Feature implementation mappings are documented in [REFERENCE_MAP.md](REFERENCE_MAP.md). The Reference repository's `reference websites.txt` is retained in the permanent source submodule and its cited gift catalogue site is documented in [GIFT_CATALOGUE.md](GIFT_CATALOGUE.md).

Keep unique source assets and their folder structure intact. Remove only verified exact duplicates, and update the submodule pointers and manifest together after a source change. When a reference repository changes, review its new tree and commit first, then update the corresponding gitlink and regenerate/check the manifest so both the source paths and in-app inventory remain aligned.
