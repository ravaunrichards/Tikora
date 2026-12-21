# Metadata

- `manifest.json`: repository-side index of asset records.
- `assets/<asset_id>.json`: one provenance record per source asset/version lineage.
- `asset-record.schema.json`: required record contract.
- `asset-record.template.json`: blank example only; never ingest the example as an asset.

The UUID in each metadata filename must match `asset_id` and the database row's `audio_assets.id`. Keep secret credentials out of records.
