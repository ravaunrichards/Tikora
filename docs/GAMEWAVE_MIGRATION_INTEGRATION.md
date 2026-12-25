# GameWave database migration integration

GameWave is developed standalone with its own numbered module SQL sources, but integrated production uses TIKORA's single global migration history and database. There is no separate GameWave migration ledger in TIKORA. GameWave and TIKORA share the existing TIKORA LiveKit project and credentials.

## Source-to-TIKORA mapping

| GameWave standalone source | TIKORA integrated migration |
|---|---|
| 001_gamewave_standalone_core.sql | 190_GameWave_Standalone_Core.sql |
| 002_gamewave_room_operations.sql | 191_GameWave_Room_Operations.sql |
| 003_gamewave_session_lifecycle.sql | 192_GameWave_Session_Lifecycle.sql |
| 004_gamewave_atomic_state_writes.sql | 193_GameWave_Atomic_State_Writes.sql |
| 005_gamewave_room_recovery.sql | 194_GameWave_Room_Recovery.sql |
| 006_gamewave_leave_membership_guard.sql | 195_GameWave_Leave_Membership_Guard.sql |
| 007_gamewave_stale_presence_expiry.sql | 196_GameWave_Stale_Presence_Expiry.sql |
| 008_gamewave_room_scoped_presence_cleanup.sql | 197_GameWave_Room_Scoped_Presence_Cleanup.sql |
| 009_gamewave_authenticated_read_grants.sql | 198_GameWave_Authenticated_Read_Grants.sql |
| 010_gamewave_rpc_permissions_and_rls_hardening.sql | 199_GameWave_RPC_Permissions_And_RLS_Hardening.sql |
| 011_gamewave_table_grants_hardening.sql | 200_GameWave_Table_Grants_Hardening.sql |
| 012_gamewave_private_rpc_implementations.sql | 201_GameWave_Private_RPC_Implementations.sql |
| 013_gamewave_authoritative_simulation.sql | 202_GameWave_Authoritative_Simulation.sql |
| 014_gamewave_input_rate_limits.sql | 203_GameWave_Input_Rate_Limits.sql |
| 015_gamewave_broadcast_sessions.sql | 204_GameWave_Broadcast_Sessions.sql |
| 016_gamewave_room_moderation.sql | 205_GameWave_Room_Moderation.sql |
| 017_gamewave_ban_management.sql | 206_GameWave_Ban_Management.sql |
| 018_gamewave_realtime_room_events.sql | 207_GameWave_Realtime_Room_Events.sql |
## Safety and migration history

- TIKORA retains global migrations 001–189, including Academy at 187–189, appends GameWave module migrations 190–207, adds GameWave Admin Centre controls at 208, and records GameWave Realtime room events at 207: exactly 208 unique manifest entries.
- GameWave's standalone manifest contains 18 numbered module files and preserves the 18 exact versions already applied to the standalone GameWave Supabase project.
- The latest standalone versions are 20261225044242 (active-ban listing) and 20261225055448 (Realtime room event publication). TIKORA's sequence 187 is Academy, whose deployed native version is `20261225053356`.
- Imported SQL files are byte-for-byte identical to GameWave source files; TIKORA's manifest stores source repository, commit, module sequence, file path and blob SHA-1.
- TIKORA's updated pgTAP moderation test validates kick, ban, blocked rejoin, active-ban listing, unban, reports, host review, non-host denial and table privileges.
- No TIKORA production migration was applied by these feature-branch changes. The disposable TIKORA Supabase CI stack must apply migrations 001–208 and pass `supabase test db` before release.

## Shared Edge Functions

`gamewave-state` and `gamewave-broadcast` are included in TIKORA's function source tree, deploy manifest, JWT configuration and CI Deno checks/tests. They use TIKORA's existing Supabase project and existing server-only LiveKit credentials; no separate LiveKit project or provider secret is introduced.

## Maintenance rule

Add future GameWave schema changes as the next numbered GameWave module migration, then append the same SQL to the next unique TIKORA global migration number. GameWave Realtime publication is recorded at global migration 207. Never insert GameWave 001–018 into TIKORA's root numbered sequence or rewrite an applied migration.


## TIKORA-owned feature governance (migration 208)

Migration `208_Tikora_GameWave_Admin_Controls.sql` is a TIKORA host-platform migration, not a GameWave standalone module migration. It stores GameWave's enabled and maintenance-mode state in TIKORA's global database history and exposes administrator-only RPCs guarded by TIKORA's existing `require_tikora_admin()` function. Changes are recorded in TIKORA's existing admin audit log. The TIKORA client reads only the safe availability fields to gate the permanent navigation entry and Go LIVE format. This does not create a separate GameWave migration ledger, Supabase project, or LiveKit project.
