# Supabase migration reconciliation evidence

**Captured:** 2026-12-23  
**Repository:** `ravaunrichards/Tikora`  
**Repository ref:** `a1aabd0cf970ad175612e66b9187fa25d90f5996`  
**Supabase project:** `wqakxkumflxptmhwktoz`  
**Scope:** read-only inventory; no database or migration history mutations.

## Snapshot

- Supabase migration records returned: **135**
- Repository migration files on `main`: **138**
- Same logical migration names with different version prefixes: **26**
- Production records with no same-name repository file: **10**
- Repository migration files with no same-name production record: **13**
- Duplicate version prefixes in repository files: **2** (`20261223170000`, `20261223180000`)

## Interpretation

The preview branch reports `MIGRATIONS_FAILED`. This is not safely repairable by blindly inserting rows into `supabase_migrations.schema_migrations`, deleting records, renaming files, resetting the branch, or applying all pending SQL.

The version drift is material: multiple logical migrations have the same names but different version prefixes in the database and repository. Some repository files are later revisions or new work. A filename match alone does not prove that the SQL bodies are identical or that a migration can be safely marked applied.

## Required reconciliation procedure

1. Freeze new hosted migration application until the ledger and schema are reconciled.
2. Retrieve and archive the exact SQL bodies for all 26 same-name/version mismatches, 10 production-only records, and 13 repository-only files.
3. Compare SQL bodies by normalized logical name and SHA-256; identify edits made after deployment.
4. Compare the live preview schema and objects against a clean replay of the intended repository migration sequence in a disposable local database.
5. Resolve duplicate repository version prefixes by assigning unique, chronological versions only after dependency/order review.
6. Prepare a reviewed, forward-only reconciliation plan. Never rewrite production migration history to make a check green.
7. Test the plan against a fresh disposable database and the existing preview branch before any production action.
8. Keep the existing Supabase preview branch; do not create another billable branch.

## Security observations from read-only checks

- Seven public SECURITY DEFINER functions are callable by `anon`. Their inspected definitions implement public discovery or public-room visibility and contain account/privacy filters; retain public access only after function-by-function product and privacy review.
- The sampled administrative SECURITY DEFINER RPCs call `public.require_tikora_admin()`; sensitive promotional-coin and gift operations additionally enforce the official Super Admin identity. This is evidence for the sampled functions, not proof for all 105 warnings.
- Supabase currently reports leaked-password protection disabled and `pg_net` installed in `public`. These are separate configuration/remediation items and were not changed in this read-only review.

## Safety boundary

No production SQL, migration ledger, branch reset, auth setting, extension relocation, or privilege grant/revoke was changed during this investigation. This document is evidence for the next reviewed repair, not authorization to mutate production.
