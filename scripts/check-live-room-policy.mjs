import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8')
const cleanupMigration = read('supabase/migrations/20261219093056_069_Drop_Redundant_Live_Rooms_Select_Policy.sql')
const restoreMigration = read('supabase/migrations/20261219143000_074_Restore_Live_Room_Host_Returning_Select_Policy.sql')

assert.ok(cleanupMigration.includes('drop policy if exists "hosts can read their own live rooms" on public.live_rooms'))
assert.ok(restoreMigration.includes('drop policy if exists "hosts can read their own live rooms" on public.live_rooms'))
assert.ok(restoreMigration.includes('create policy "hosts can read their own live rooms"'))
assert.ok(restoreMigration.includes('for select\nto authenticated\nusing (host_id = (select auth.uid()))'))
assert.doesNotMatch(restoreMigration, /drop table|truncate|delete from|alter table/i)

const consolidatedMigration = read('supabase/migrations/20261219225029_079_Consolidate_Live_Room_Select_Policies.sql')

assert.ok(consolidatedMigration.includes('drop policy if exists "live rooms are visible to their audience and members" on public.live_rooms'))
assert.ok(consolidatedMigration.includes('drop policy if exists "hosts can read their own live rooms" on public.live_rooms'))
assert.match(consolidatedMigration, /for select\s+to anon\s+using \(public\.can_view_tikora_live_room\(id\)\)/)
assert.match(consolidatedMigration, /for select\s+to authenticated\s+using \([\s\S]*host_id = \(select auth\.uid\(\)\)[\s\S]*or public\.can_view_tikora_live_room\(id\)[\s\S]*\)/)
assert.doesNotMatch(consolidatedMigration, /drop table|truncate|delete from|alter table/i)

console.log('Verified LIVE room SELECT policies preserve anon public visibility and authenticated host/member/follower visibility with one policy per role.')
