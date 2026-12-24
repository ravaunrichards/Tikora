# Tikora numbered migration system

Tikora's migration source is stored as `supabase/migrations/NNN_Descriptive_Title.sql`. The immutable native Supabase version is stored beside it in `supabase/migration-manifest.json`.

The conversion preserves the 182 production version identifiers, changes only repository filenames and dependent references, and does not apply or replay DDL in production. CI reconstructs a timestamped temporary Supabase project before the CLI's disposable local reset/test workflow.

To create a new migration, use `npm run migration:new -- --name <descriptive_name>`. Then edit the SQL, run `npm run check:migrations`, and validate the full chain with the staging commands documented in `supabase/migrations/README.md`.

The 12 identical historical SQL bodies have later no-op marker files. Their original Git blob hashes and canonical earlier sequence numbers remain recorded in the manifest. No production history row was deleted or rewritten by this repository conversion.
