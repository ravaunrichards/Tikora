# Supabase-native numbered migrations

This folder is the canonical migration source and is read directly by the Supabase GitHub integration and Supabase CLI. Every file uses the native format \`YYYYMMDDHHMMSS_NNN_Descriptive_Title.sql\`: the first 14 digits are the exact Supabase migration version, and the following three digits preserve Tikora's continuous human-facing sequence from \`001\` through \`182\`.

The matching sequence, version and source SQL Git blob hash are recorded in \`../migration-manifest.json\`. Do not rename an applied migration to a different timestamp, rewrite its SQL, delete its history row, or reuse a sequence/version. Add new files with \`npm run migration:new -- --name descriptive_feature\`, then validate with \`npm run check:migrations\`.

CI still materializes a disposable copy outside the repository for local Supabase replay. The copy keeps each filename unchanged; it does not synthesize or alter migration versions.
