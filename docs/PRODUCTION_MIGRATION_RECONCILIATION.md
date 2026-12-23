# TIKORA Production Migration Reconciliation — Read-only Drift Matrix

**Refreshed:** 2026-12-23  
**Repository:** `ravaunrichards/Tikora`, main `d5082e77fed62cfaae8f8be9bfd8972d6e20622b`  
**Supabase project:** `wqakxkumflxptmhwktoz` (`ACTIVE_HEALTHY`)

## Executive result

The Git repository has **131** timestamped SQL migration files. Supabase production records **135** applied migration-history entries.

Comparison uses the repository filename after removing only its 14-digit timestamp prefix, compared with the Supabase migration `name` field. It preserves numbered logical names such as `001_tikora_core`.

| Comparison | Count |
|---|---:|
| Repository migration files | 131 |
| Production migration-history entries | 135 |
| Same logical name in both | 126 |
| Same name, different version identifier | 26 |
| Same name and same version identifier | 100 |
| Repository-only names | 5 |
| Production-only names | 9 |

The arithmetic reconciles: 100 + 26 + 5 = 131 repository files; 100 + 26 + 9 = 135 production records.

**This is migration-history drift, not proof that the underlying database schema is inconsistent or that differently versioned SQL is equivalent.** No production migration, schema, migration-history row, grant, function or scheduled job was changed during this comparison.

## 1. Same logical name, different version identifier

| Logical name | Repository file version | Production history version |
|---|---:|---:|
| `phase4_group_messaging` | `20261220230000` | `20261220231207` |
| `phase6_engagement_integrity` | `20261220233300` | `20261220234711` |
| `phase6_view_signal_integrity` | `20261220233400` | `20261220234713` |
| `phase7_independent_cohost_capacity` | `20261220235900` | `20261221000030` |
| `phase7_guest_settings_search_path` | `20261221000100` | `20261221000431` |
| `phase8_live_battles_powerups` | `20261221010000` | `20261221002140` |
| `phase8_battle_write_protection` | `20261221013000` | `20261221002312` |
| `phase8_battle_runtime_completion` | `20261221014000` | `20261221002446` |
| `phase8_function_search_path_hardening` | `20261221015000` | `20261221002524` |
| `phase8_private_battle_invitations` | `20261221016000` | `20261221002623` |
| `phase8_individual_battle_validation` | `20261221017000` | `20261221002725` |
| `phase8_live_cohost_invitation_validation` | `20261221018000` | `20261221002804` |
| `phase8_battle_realtime_publication` | `20261221019000` | `20261221002825` |
| `public_profile_social_stats` | `20261221020000` | `20261221033057` |
| `revoke_client_execution_from_internal_trigger_functions` | `20261221100000` | `20261221060338` |
| `optimize_live_battle_and_creator_playlist_rls_policies` | `20261221110000` | `20261221061408` |
| `index_remaining_unindexed_foreign_keys` | `20261221120000` | `20261221062424` |
| `unified_real_audio_library` | `20261221130000` | `20261223015413` |
| `audio_asset_storage_integrity` | `20261221145000` | `20261223015415` |
| `audio_backend_services` | `20261221150000` | `20261223015418` |
| `audio_asset_management` | `20261221160000` | `20261223015419` |
| `audio_security_performance` | `20261221170000` | `20261223015421` |
| `audio_automated_verification` | `20261221180000` | `20261223015423` |
| `payment_merchant_admin_settings` | `20261221220000` | `20261221210309` |
| `activate_league_divisions_d5_default` | `20261222100000` | `20261222101840` |
| `enforce_one_live_room_per_host` | `20261222190000` | `20261222235244` |

The same logical name with different version metadata must be investigated. Do not change a filename to match production, stamp a migration as applied, or replay the SQL merely to make the version columns align.

## 2. Repository-only migrations

These five files are present in main but have no exact same logical name in the current production history:

1. `20261221140000_meetwave_core`
2. `20261222110000_enterprise_autonomous_diagnostics`
3. `20261222210000_restrict_repair_audit_event_mutations`
4. `20261223010000_live_room_host_heartbeat_rpc`
5. `20261223020000_filter_private_accounts_from_league_division_rankings`

The last item contains the merged League leaderboard private/inactive account filter correction. Its code and CI checks are in main; **the migration is not applied to production**.

## 3. Production-only migration-history entries

These nine entries exist in the live migration history but no file with the same logical name exists in main:

| Production version | Production migration name |
|---|---|
| `20261221222629` | `optimize_rls_policy_performance_and_dedupe` |
| `20261221222645` | `restrict_profile_admin_probe_to_authenticated_users` |
| `20261221222709` | `limit_profile_admin_probe_to_service_role` |
| `20261221222752` | `restore_authenticated_profile_admin_probe_access` |
| `20261222035603` | `consolidate_meetwave_schema_into_tikora` |
| `20261222035623` | `meetwave_audit_sequence_default` |
| `20261222035659` | `restrict_meetwave_internal_rpc_execution` |
| `20261222204906` | `enterprise_autonomous_diagnostics_20261222110000` |
| `20261222204924` | `restrict_repair_audit_event_mutations_20261222210000` |

Some appear semantically related to repository-only migrations (for example, the suffixed enterprise diagnostics and repair-audit names), but names alone do not establish SQL equivalence, correct ordering, or that all objects and permissions are represented. These must remain separate entries in the reconciliation until the executed SQL or a trustworthy deployment artifact is recovered.

## 4. Reconciliation procedure

1. **Freeze and snapshot.** Take and verify a production backup/snapshot. Export schema-only DDL for `public`, `private`, extensions, functions, triggers, policies, grants, storage buckets, publication membership, Vault metadata names and cron job definitions. Do not export credential values into the repo.
2. **Recover applied SQL provenance.** For each 26 version-drift pair and nine production-only entries, recover the exact SQL from deployment artifacts, CI artifacts, Git history, backups or a trusted operator-controlled migration archive. If exact SQL cannot be recovered, mark it `UNKNOWN`; do not reconstruct it from a function snapshot and pretend it is original.
3. **Compare effects.** Compare ordered DDL effects and current database objects: tables/columns/constraints/indexes; policies and grants; function definitions, owners, volatility, SECURITY DEFINER, search_path and execute privileges; triggers; extensions; storage objects; publications; cron schedules; and RLS state. Identify later migrations that superseded, repaired or reverted earlier effects.
4. **Rebuild a disposable staging database.** Replay the canonical repository migration sequence from empty state, apply verified production-only changes as reviewed forward migrations where appropriate, then compare its schema/object fingerprint with a sanitized production schema snapshot.
5. **Choose a non-destructive baseline strategy.** Determine whether repository files should be renamed, new canonical migrations should represent missing effects, or production's history should be reconciled through an explicit, reviewed migration-history repair. Supabase migration history must only be changed when a DBA can demonstrate the exact already-applied SQL effect and ordering. Preserve an immutable map of original and canonical version identifiers.
6. **Test restore and forward deployment.** Perform a full restore rehearsal and staging deploy, run CI and access tests, then obtain explicit release approval for any production change. Apply only forward, idempotent, reviewed changes with post-deploy verification.

## 5. Hard safety boundary

Until steps 1–4 are complete and reviewed:

- Do **not** run `supabase db push` against production.
- Do **not** reset production or drop/recreate schemas.
- Do **not** delete, reorder, rename or stamp migration-history records as a shortcut.
- Do **not** replay repository-only migrations on production based only on their names.
- Do **not** revoke SECURITY DEFINER grants globally or add broad RLS policies to make advisor warnings disappear.
- Do **not** claim a green disposable Supabase replay establishes production migration parity.

## 6. Current related remediation state

- League privacy filter: merged in PR #464, source + CI checks present; migration pending production reconciliation.
- MeetWave stale-room cleanup: exact deployed source restored to GitHub; current deployed and repository Edge Function slug inventories match 25/25.
- System recovery and provider diagnostics: production Edge Functions were manually deployed via the connected Supabase integration after validated source checks. Automated deployment workflow has been decoupled from Render credentials; normal main CI/deploy checks must confirm subsequent automation.
- Production Edge Functions: 25 listed, 25 ACTIVE at this refresh.
- Production migrations: 135 records; no production migration mutation made as part of this report.

**Conclusion:** This is a release blocker for any new database migration. It is not evidence that production is currently down; the project reports `ACTIVE_HEALTHY`. It means the repository cannot yet be used as a trustworthy, complete migration replay source for the current production database without further reconciliation.
