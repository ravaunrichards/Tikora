# GameWave database migration integration

## Decision

GameWave has one SQL module source set and two deployment modes:

- Standalone development uses the dedicated GameWave Supabase project and its numbered module files 001_gamewave_*.sql through 016_gamewave_*.sql.
- Integrated production uses TIKORA's existing Supabase project and TIKORA's one global migration manifest. The GameWave SQL bodies are appended as TIKORA migrations 187_GameWave_*.sql through 202_GameWave_*.sql.

There is no second GameWave migration ledger inside TIKORA. The integrated application uses TIKORA's Auth/database project and the existing TIKORA LiveKit project and credentials.

## Why the two numbering spaces are different

TIKORA already owns global migrations 001–186. Reusing GameWave's 001–016 names as top-level TIKORA migrations would collide with those names and with the sequential manifest. The imported SQL therefore receives globally unique TIKORA numbers 187–202. The same SQL is preserved byte-for-byte; the migration manifest records source provenance.

## Source-to-TIKORA mapping

| GameWave standalone source | TIKORA integrated migration |
|---|---|
| 001_gamewave_standalone_core.sql | 187_GameWave_Standalone_Core.sql |
| 002_gamewave_room_operations.sql | 188_GameWave_Room_Operations.sql |
| 003_gamewave_session_lifecycle.sql | 189_GameWave_Session_Lifecycle.sql |
| 004_gamewave_atomic_state_writes.sql | 190_GameWave_Atomic_State_Writes.sql |
| 005_gamewave_room_recovery.sql | 191_GameWave_Room_Recovery.sql |
| 006_gamewave_leave_membership_guard.sql | 192_GameWave_Leave_Membership_Guard.sql |
| 007_gamewave_stale_presence_expiry.sql | 193_GameWave_Stale_Presence_Expiry.sql |
| 008_gamewave_room_scoped_presence_cleanup.sql | 194_GameWave_Room_Scoped_Presence_Cleanup.sql |
| 009_gamewave_authenticated_read_grants.sql | 195_GameWave_Authenticated_Read_Grants.sql |
| 010_gamewave_rpc_permissions_and_rls_hardening.sql | 196_GameWave_RPC_Permissions_And_RLS_Hardening.sql |
| 011_gamewave_table_grants_hardening.sql | 197_GameWave_Table_Grants_Hardening.sql |
| 012_gamewave_private_rpc_implementations.sql | 198_GameWave_Private_RPC_Implementations.sql |
| 013_gamewave_authoritative_simulation.sql | 199_GameWave_Authoritative_Simulation.sql |
| 014_gamewave_input_rate_limits.sql | 200_GameWave_Input_Rate_Limits.sql |
| 015_gamewave_broadcast_sessions.sql | 201_GameWave_Broadcast_Sessions.sql |
| 016_gamewave_room_moderation.sql | 202_GameWave_Room_Moderation.sql |

## Migration history safety

- The 16 standalone remote Supabase version identifiers are preserved in GameWave's supabase/migration-manifest.json; only source filenames are normalized.
- The TIKORA manifest retains its original first 186 entries and appends 16 new entries, making 202 total.
- TIKORA's imported entries use the same native 14-digit version IDs and SQL Git blob SHA-1 values as their standalone counterparts.
- Standalone GameWave moderation migration version 20261225043329 is applied and its SQL integration test passed in a rollback transaction.
- No migration has been applied to the TIKORA production database by this change. The TIKORA CI disposable Supabase stack is the validation target before production release.
- Production application occurs only through the established TIKORA backend release path.

## Ongoing maintenance

For any later GameWave schema change, add a new numbered GameWave module source migration, update its manifest, and import that SQL into the next unused TIKORA global migration sequence. Never edit a migration already applied to either database; use a new forward-only migration.
