# TIKORA Production Migration and Security Inventory — 2026-12-29

**Project:** `wqakxkumflxptmhwktoz` (`ACTIVE_HEALTHY`)  
**Repository:** `ravaunrichards/Tikora`  
**Method:** Read-only GitHub migration-tree inventory, Supabase migration-history listing, and Supabase security issue/advisor checks.

## Migration inventory

The current main branch contains **238** SQL files in `supabase/migrations/`. The production Supabase migration history contains **249** entries.

For a name-level comparison, the numeric repository sequence prefix (for example, `238_`) and the `.sql` suffix were removed, and names were compared case-insensitively. This yields:

| Measure | Repository | Production history |
|---|---:|---:|
| Migration entries | 238 | 249 |
| Distinct normalized logical names | 211 | 221 |
| Logical names with repeated entries | 27 | 28 |

All 238 repository migration entries have matching normalized logical names in production history. Production contains **11 additional history entries** beyond the repository's name-level multiset:

- An additional `wipay_wallet_card_checkout` history entry.
- `lead_broadcast_core`.
- `tikpoint_pos_core`.
- `tikpoint_pos_atomic_checkout`.
- `tikpoint_pos_organization_bootstrap`.
- `tikpoint_pos_operations`.
- `tikpoint_pos_purchasing_returns`.
- `tikpoint_pos_cash_refund_drawer_reconciliation`.
- `tikpoint_pos_invoices`.
- `tikpoint_pos_policy_performance`.
- `tikpoint_pos_customer_access_hardening`.

The repository and production history both contain repeated logical names at several sequence numbers. These repeats must be preserved as separate ordered migration entries; matching a normalized name does not establish that two SQL files or two applied migrations have equivalent effects.

**Important limitation:** This is an inventory comparison, not schema parity verification. It does not prove that repository SQL matches the SQL actually applied in production, that objects and grants are equivalent, or that a clean replay would reproduce production. The earlier `PRODUCTION_MIGRATION_RECONCILIATION.md` is a historical 2026-12-23 snapshot and should not be treated as the current migration count.

## Security advisor snapshot

The production security advisor returned these findings:

| Check | Severity | Affected count |
|---|---|---:|
| RLS enabled with no policy | INFO | 104 |
| Public execution of SECURITY DEFINER functions | WARNING | 13 |
| Authenticated execution of SECURITY DEFINER functions | WARNING | 256 |
| Extension installed in the public schema | WARNING | 1 |
| Leaked-password protection disabled | WARNING | 1 |

The critical-severity security check returned no findings. The 104 RLS-enabled/no-policy tables are fail-closed for ordinary client roles unless another privileged path exists; they are not automatically vulnerabilities. SECURITY DEFINER findings require function-by-function review: some functions are intentional public read RPCs or trigger functions, while administrative RPCs must enforce authorization inside their bodies. Do not revoke grants globally merely to silence the linter.

Leaked-password protection is disabled in the current Auth configuration. The connected Supabase project tools available during this audit expose database and project inspection but no Auth password-protection setting update; enabling it requires the supported Supabase Auth configuration interface or management API and must be separately verified.

## MixWave integration observations

- MixWave and MixWave Chat continue to reuse the existing TIKORA Supabase project and LiveKit token service; no MixWave-specific database or LiveKit project was introduced.
- The `tikora-media` bucket is private and has a **250 MiB global object limit**.
- MixWave Chat currently enforces a **25 MiB client-side attachment limit** for direct and group attachments. The shared bucket/storage policy does not currently impose a Chat-specific server-side 25 MiB boundary.
- Direct-message metadata is protected by participant and block-aware RLS; group message and group-media policies enforce group membership and blocked-account checks.
- Group calling reuses the existing TIKORA group-call records, protected RPCs and authenticated `livekit-token` Edge Function.
- Live multi-account/device attachment and call tests remain pending; source/CI success is not runtime verification.

## Change and safety record

No production schema, migration-history row, policy, grant, function, extension, storage bucket, Auth setting, or credential was changed during this inventory.

## Required follow-up before new production migrations

1. Recover and compare the exact applied SQL/provenance for the 11 additional production history entries.
2. Compare ordered schema effects, policies, grants, function definitions, triggers, storage policies, publications and scheduled jobs.
3. Rehearse a clean/staging replay and restore before selecting a canonical baseline.
4. Review SECURITY DEFINER functions individually and decide which public/authenticated grants are intentional.
5. Enable leaked-password protection through the supported Auth configuration path and verify the setting.
6. Add a server-enforced Chat-specific attachment limit through a reviewed, staged storage-policy change once migration reconciliation is complete.

Until that work is complete, do not reset production, rewrite migration history, blindly replay old migrations, or claim name-level matching establishes schema parity.
