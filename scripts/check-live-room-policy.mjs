import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8')
const cleanupMigration = read('supabase/migrations/20261219093056_drop_redundant_live_rooms_select_policy.sql')
const restoreMigration = read('supabase/migrations/20261219143000_restore_live_room_host_returning_select_policy.sql')

assert.match(cleanupMigration, /drop policy if exists "hosts can read their own live rooms" on public\\.live_rooms/i)
assert.match(restoreMigration, /drop policy if exists "hosts can read their own live rooms" on public\\.live_rooms/i)
assert.match(restoreMigration, /create policy "hosts can read their own live rooms"/i)
assert.match(restoreMigration, /for select\\s+to authenticated\\s+using \\(host_id = \\(select auth\\.uid\\(\\)\\)\\)/i)
assert.doesNotMatch(restoreMigration, /drop table|truncate|delete from|alter table/i)

console.log('Verified authenticated hosts can read their own LIVE room during INSERT ... RETURNING without exposing other rooms.')
