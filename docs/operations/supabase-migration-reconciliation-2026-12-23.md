# Supabase migration reconciliation evidence

**Captured:** 2026-12-23 (UTC)  
**Repository:** `ravaunrichards/Tikora`  
**Repository ref:** `1328295449524e5529c113c46a03844f33768542`  
**Supabase project:** `wqakxkumflxptmhwktoz`  
**Scope:** read-only migration inventory and security observations; no database or migration-history mutations.

## Snapshot after PR #491

- Supabase migration ledger rows returned: **135**
- Repository SQL migration files on `main`: **138**
- Unique repository migration names: **138**
- Unique ledger migration names: **135**
- Same logical migration names with different version prefixes: **26**
- Repository-only logical migration names: **12**
- Ledger-only logical migration names: **9**
- Duplicate repository version prefixes: **0**

PR #491 (`fix(db): resolve duplicate Supabase migration versions`) was merged into `main` as commit `1328295449524e5529c113c46a03844f33768542`. It renamed the two colliding repository migration filenames to unique chronological prefixes and updated the corresponding filename-based tests. The migration SQL bodies were preserved. Its disposable local Supabase migration replay and sequential-version validation passed.

## Current Supabase branch status

The connected Supabase project reports `ACTIVE_HEALTHY`. Its branch inventory currently returns one branch record named `main`, with status `MIGRATIONS_FAILED`. No separate preview branch is visible in that response. No branch was reset, rebased, recreated, or deleted during this review.

The healthy project status does not mean the branch migration ledger is reconciled. These are separate facts and must remain separate in release reporting.

## Interpretation

The ledger drift is still material. Twenty-six logical migration names appear in both inventories but have different version prefixes. Twelve repository migration names have no same-name ledger record, and nine ledger names have no same-name repository file.

A filename match does not prove the SQL bodies are identical. A version mismatch does not prove that the repository SQL is absent from the live schema. Some files may be later revisions or new work. The two duplicate repository version prefixes are resolved, but the broader production/branch drift is not.

Do not repair this by blindly inserting rows into `supabase_migrations.schema_migrations`, deleting ledger rows, renaming more files without dependency review, resetting the branch, or applying every pending SQL file.

## Required forward-only reconciliation procedure

1. Archive the exact SQL bodies for all 26 same-name/version mismatches, 12 repository-only files, and 9 ledger-only records.
2. Compare SQL bodies by normalized logical name and SHA-256; identify edits made after deployment.
3. Inspect the current schema and relevant database objects, then compare them against a clean replay of the intended migration sequence in a disposable local database.
4. Determine which repository-only migrations are genuinely unapplied, already represented by equivalent schema changes, or superseded.
5. Determine the provenance of ledger-only records and recover their SQL from the relevant deployment/repository history before deciding how they should be represented.
6. Prepare a reviewed, forward-only reconciliation plan with dependency/order analysis and a rollback strategy.
7. Test the plan against a fresh disposable database and the existing `main` branch only after its purpose and status are confirmed.
8. Keep the existing Supabase resources. Do not create another billable branch or rewrite production migration history to make a check green.

Hosted migrations must remain blocked from automatic application until the ledger/schema comparison is reviewed and an explicit reconciliation release is approved.

## Security observations from read-only checks

- The Supabase issue scan reports **7** public `SECURITY DEFINER` functions executable by `anon` and **105** executable by `authenticated`. Sampled public read/discovery functions were inspected; they constrain access to public rooms or public profiles and include account/privacy checks. This is not a substitute for reviewing every function.
- Sampled administrative RPCs use `public.require_tikora_admin()`; sensitive promotional coin and gift operations also have additional Super Admin checks. This sampling does not prove all administrative functions are safe.
- Leaked-password protection is currently reported disabled in Supabase Auth.
- `pg_net` is installed in the `public` schema.
- The advisor also reports RLS-enabled tables without policies, unindexed foreign keys, and unused indexes. These require table/function-level classification; do not add broad policies or drop indexes automatically.

## Safety boundary

No production SQL, migration ledger, branch reset/rebase, authentication setting, extension relocation, or privilege grant/revoke was changed during this investigation. This document is current inventory evidence for a separately reviewed repair, not authorization to mutate production.
